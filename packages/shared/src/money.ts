import Decimal from 'decimal.js';

/**
 * Money helpers. Never use JS `number` for money (spec §12).
 * Amounts travel as strings over the API and as Prisma.Decimal in the database.
 */
export type MoneyInput = Decimal.Value;

export interface Money {
  amount: string;
  /** ISO 4217 code, e.g. "LKR". */
  currency: string;
}

const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export function toDecimal(value: MoneyInput): Decimal {
  return new D(value);
}

/** Round to the currency's minor unit (2 decimals by default). */
export function roundMoney(value: MoneyInput, decimals = 2): string {
  return new D(value).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toFixed(decimals);
}

export function sumMoney(values: readonly MoneyInput[], decimals = 2): string {
  return roundMoney(
    values.reduce<Decimal>((acc, v) => acc.plus(v), new D(0)),
    decimals,
  );
}

/** quantity x unitPrice, plus tax at `taxRatePercent`. Rounded per line. */
export function lineTotal(
  quantity: MoneyInput,
  unitPrice: MoneyInput,
  taxRatePercent: MoneyInput = 0,
  decimals = 2,
): { subtotal: string; tax: string; total: string } {
  const subtotal = roundMoney(new D(quantity).times(unitPrice), decimals);
  const tax = roundMoney(new D(subtotal).times(taxRatePercent).dividedBy(100), decimals);
  return { subtotal, tax, total: roundMoney(new D(subtotal).plus(tax), decimals) };
}

export function isValidCurrency(code: string): boolean {
  return /^[A-Z]{3}$/.test(code);
}

export interface LineAmounts {
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
}

/**
 * One quote or invoice line: quantity x unit price, less a percentage discount,
 * plus tax on what remains. Each part is rounded to the currency's minor unit,
 * so the document totals below always add up exactly (AC-09).
 */
export function documentLine(
  line: {
    quantity: MoneyInput;
    unitPrice: MoneyInput;
    discountPercent?: MoneyInput;
    taxRate?: MoneyInput;
  },
  decimals = 2,
): LineAmounts {
  const subtotal = roundMoney(new D(line.quantity).times(line.unitPrice), decimals);
  const discount = roundMoney(
    new D(subtotal).times(line.discountPercent ?? 0).dividedBy(100),
    decimals,
  );
  const taxable = new D(subtotal).minus(discount);
  const tax = roundMoney(taxable.times(line.taxRate ?? 0).dividedBy(100), decimals);
  return { subtotal, discount, tax, total: roundMoney(taxable.plus(tax), decimals) };
}

/** Totals of a document's lines: total = subtotal - discount + tax, to the cent. */
export function documentTotals(lines: LineAmounts[], decimals = 2): LineAmounts {
  return {
    subtotal: sumMoney(
      lines.map((l) => l.subtotal),
      decimals,
    ),
    discount: sumMoney(
      lines.map((l) => l.discount),
      decimals,
    ),
    tax: sumMoney(
      lines.map((l) => l.tax),
      decimals,
    ),
    total: sumMoney(
      lines.map((l) => l.total),
      decimals,
    ),
  };
}

/** What is still owed: never below zero in display, exact in storage. */
export function balanceDue(total: MoneyInput, paid: MoneyInput, decimals = 2) {
  return roundMoney(new D(total).minus(paid), decimals);
}

export function compareMoney(a: MoneyInput, b: MoneyInput) {
  return new D(a).comparedTo(b);
}
