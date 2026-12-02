import type { Prisma, TenantTx } from '@workproof/db';

/**
 * Customer data access. Every function takes the transaction from withTenant(),
 * so Row-Level Security scopes every query to the caller's company.
 */

export const summaryInclude = {
  _count: { select: { sites: true } },
  contacts: { where: { isPrimary: true }, take: 1, select: { name: true } },
} satisfies Prisma.CustomerInclude;

export function listCustomers(
  tx: TenantTx,
  where: Prisma.CustomerWhereInput,
  take: number,
  cursor?: string,
) {
  return tx.customer.findMany({
    where,
    include: summaryInclude,
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    take,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
}
export type CustomerSummaryRow = Prisma.PromiseReturnType<typeof listCustomers>[number];

export const detailInclude = {
  sites: { orderBy: [{ status: 'asc' }, { label: 'asc' }] },
  contacts: { orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }] },
  _count: { select: { notes: true } },
} satisfies Prisma.CustomerInclude;

export function findCustomer(tx: TenantTx, id: string) {
  return tx.customer.findUnique({ where: { id }, include: detailInclude });
}
export type CustomerDetailRow = NonNullable<Prisma.PromiseReturnType<typeof findCustomer>>;

export function listNotes(tx: TenantTx, customerId: string) {
  return tx.customerNote.findMany({
    where: { customerId },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
}

/** Everything held about the company's customers, for the CSV export. */
export function allForExport(tx: TenantTx, tenantId: string) {
  return tx.customer.findMany({
    where: { tenantId },
    include: { _count: { select: { sites: true, contacts: true } } },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
}

/** Everything held about one customer, for a data access request. */
export function fullRecord(tx: TenantTx, id: string) {
  return tx.customer.findUnique({
    where: { id },
    include: { sites: true, contacts: true, notes: { orderBy: { createdAt: 'asc' } } },
  });
}
