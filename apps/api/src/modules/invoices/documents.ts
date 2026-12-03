import { Prisma, type TenantTx } from '@workproof/db';
import {
  currencyDecimals,
  documentLine,
  documentTotals,
  type LineAmounts,
  type LineInput,
} from '@workproof/shared';
import { AppError } from '../../common/errors/app-error';
import { recordActivity } from '../../common/events/activity';
import type { AuthContext } from '../../types/express';

/**
 * Shared by quotes and invoices (spec §6.9): line maths in exact decimals,
 * rounded to the currency's minor unit, and per-company document numbers.
 */

export type Ctx = { auth: AuthContext; requestId: string };

export function priceLines(lines: LineInput[], currency: string) {
  const decimals = currencyDecimals(currency);
  const amounts = lines.map((l) => documentLine(l, decimals));
  const totals = documentTotals(amounts, decimals);
  const rows = lines.map((l, i) => {
    const a = amounts[i]!;
    return {
      description: l.description,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      discountPercent: l.discountPercent ?? '0',
      taxRate: l.taxRate ?? '0',
      lineSubtotal: a.subtotal,
      lineDiscount: a.discount,
      lineTax: a.tax,
      lineTotal: a.total,
      sortOrder: i,
    };
  });
  return {
    rows,
    totals: {
      subtotal: totals.subtotal,
      discountTotal: totals.discount,
      taxTotal: totals.tax,
      total: totals.total,
    } satisfies Record<string, string>,
  };
}

export type PricedTotals = ReturnType<typeof priceLines>['totals'];
export type { LineAmounts };

/** The next number in a company's sequence (row lock: no two documents share one). */
export async function nextNumber(
  tx: TenantTx,
  tenantId: string,
  column: 'quote_sequence' | 'invoice_sequence',
) {
  const rows =
    column === 'quote_sequence'
      ? await tx.$queryRaw<{ n: number }[]>`
          UPDATE "tenants" SET "quote_sequence" = "quote_sequence" + 1 WHERE "id" = ${tenantId}::uuid
          RETURNING "quote_sequence" AS n`
      : await tx.$queryRaw<{ n: number }[]>`
          UPDATE "tenants" SET "invoice_sequence" = "invoice_sequence" + 1 WHERE "id" = ${tenantId}::uuid
          RETURNING "invoice_sequence" AS n`;
  return rows[0]!.n;
}

/** A money value from the database, as a string with the currency's decimals. */
export function money(v: Prisma.Decimal | string | number, currency: string) {
  const d = v instanceof Prisma.Decimal ? v : new Prisma.Decimal(v);
  return d.toFixed(currencyDecimals(currency));
}

export async function companyCurrency(tx: TenantTx, tenantId: string) {
  const t = await tx.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { baseCurrency: true },
  });
  return t.baseCurrency;
}

export async function activeCustomer(tx: TenantTx, customerId: string) {
  const c = await tx.customer.findUnique({ where: { id: customerId } });
  if (!c) throw AppError.notFound('Customer');
  if (c.status !== 'ACTIVE' || c.anonymizedAt) {
    throw new AppError('VALIDATION_ERROR', 'This customer is archived.', [
      { field: 'customerId', issue: 'customer_inactive' },
    ]);
  }
  return c;
}

export function audit(
  tx: TenantTx,
  { auth, requestId }: Ctx,
  e: {
    entityType: 'quote' | 'invoice' | 'expense';
    entityId: string;
    action: string;
    before?: object;
    after?: object;
    metadata?: object;
    reason?: string | null;
  },
) {
  return recordActivity(tx, {
    tenantId: auth.tenantId,
    actorId: auth.userId,
    requestId,
    ...(e as Omit<Parameters<typeof recordActivity>[1], 'tenantId' | 'actorId'>),
  });
}

/** "Today" as a calendar date in UTC (due and expiry dates are calendar dates). */
export const today = () => new Date(new Date().toISOString().slice(0, 10));

export function lineDto(
  l: {
    id: string;
    description: string;
    quantity: Prisma.Decimal;
    unitPrice: Prisma.Decimal;
    discountPercent: Prisma.Decimal;
    taxRate: Prisma.Decimal;
    lineSubtotal: Prisma.Decimal;
    lineDiscount: Prisma.Decimal;
    lineTax: Prisma.Decimal;
    lineTotal: Prisma.Decimal;
  },
  currency: string,
) {
  return {
    id: l.id,
    description: l.description,
    quantity: l.quantity.toString(),
    unitPrice: l.unitPrice.toString(),
    discountPercent: l.discountPercent.toString(),
    taxRate: l.taxRate.toString(),
    subtotal: money(l.lineSubtotal, currency),
    discount: money(l.lineDiscount, currency),
    tax: money(l.lineTax, currency),
    total: money(l.lineTotal, currency),
  };
}
