import { prisma, withTenant, type Prisma } from '@workproof/db';
import { type CreateExpenseInput, type FinanceListQuery } from '@workproof/shared';
import { AppError } from '../../common/errors/app-error';
import { decodeCursor, toCursorPage } from '../../common/http/pagination';
import type { AuthContext } from '../../types/express';
import { audit, companyCurrency, money, type Ctx } from '../invoices/documents';
import { jobScope } from '../jobs/jobs.policy';

/** F12 expenses: staff submit, a different person with expense.approve decides. */

type Row = Prisma.ExpenseGetPayload<{
  include: { job: { select: { id: true; jobNumber: true; title: true } } };
}>;

async function names(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  if (!unique.length) return new Map<string, string>();
  const users = await prisma.user.findMany({
    where: { id: { in: unique } },
    select: { id: true, name: true },
  });
  return new Map(users.map((u) => [u.id, u.name]));
}

function toDto(e: Row, who: Map<string, string>) {
  return {
    id: e.id,
    category: e.category,
    description: e.description,
    amount: money(e.amount, e.currency),
    currency: e.currency,
    occurredAt: e.occurredAt.toISOString().slice(0, 10),
    status: e.status,
    job: e.job ? { id: e.job.id, number: `J-${e.job.jobNumber}`, title: e.job.title } : null,
    submittedBy: e.submittedBy ? { id: e.submittedBy, name: who.get(e.submittedBy) ?? null } : null,
    approvedBy: e.approvedBy ? { id: e.approvedBy, name: who.get(e.approvedBy) ?? null } : null,
    decidedAt: e.decidedAt?.toISOString() ?? null,
    decisionReason: e.decisionReason,
  };
}

const include = { job: { select: { id: true, jobNumber: true, title: true } } } as const;

/** Approvers see everyone's; others see their own. */
export async function list(auth: AuthContext, q: FinanceListQuery) {
  const page = await withTenant(auth.tenantId, async (tx) => {
    const statuses = q.status?.split(',').filter(Boolean);
    const rows = await tx.expense.findMany({
      where: {
        tenantId: auth.tenantId,
        ...(auth.permissions.has('expense.approve') ? {} : { submittedBy: auth.userId }),
        ...(statuses?.length ? { status: { in: statuses as never } } : {}),
      },
      include,
      orderBy: [{ occurredAt: 'desc' }, { id: 'asc' }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: decodeCursor(q.cursor)! }, skip: 1 } : {}),
    });
    return toCursorPage(rows, q.limit);
  });
  const who = await names(page.items.flatMap((e) => [e.submittedBy, e.approvedBy]));
  return { ...page, items: page.items.map((e) => toDto(e, who)) };
}

export async function create(ctx: Ctx, input: CreateExpenseInput) {
  const { auth } = ctx;
  const row = await withTenant(auth.tenantId, async (tx) => {
    if (input.jobId) {
      const job = await tx.job.findFirst({ where: { AND: [{ id: input.jobId }, jobScope(auth)] } });
      if (!job) throw AppError.notFound('Job');
    }
    const e = await tx.expense.create({
      data: {
        tenantId: auth.tenantId,
        jobId: input.jobId ?? null,
        category: input.category,
        description: input.description ?? null,
        amount: input.amount,
        currency: input.currency ?? (await companyCurrency(tx, auth.tenantId)),
        occurredAt: new Date(input.occurredAt),
        submittedBy: auth.userId,
      },
      include,
    });
    await audit(tx, ctx, {
      entityType: 'expense',
      entityId: e.id,
      action: 'expense.submitted',
      metadata: { amount: e.amount.toString(), currency: e.currency },
    });
    return e;
  });
  return toDto(row, await names([row.submittedBy]));
}

/** Approve or reject: never your own expense (separation of duties). */
export async function decide(ctx: Ctx, id: string, d: { approve: boolean; reason?: string }) {
  const { auth } = ctx;
  const row = await withTenant(auth.tenantId, async (tx) => {
    const e = await tx.expense.findUnique({ where: { id } });
    if (!e) throw AppError.notFound('Expense');
    if (e.submittedBy === auth.userId) {
      throw new AppError('FORBIDDEN', 'Someone else must approve your own expenses.');
    }
    const { count } = await tx.expense.updateMany({
      where: { id, status: 'SUBMITTED' },
      data: {
        status: d.approve ? 'APPROVED' : 'REJECTED',
        approvedBy: auth.userId,
        decidedAt: new Date(),
        decisionReason: d.reason ?? null,
      },
    });
    if (count !== 1) throw new AppError('CONFLICT', 'This expense has already been decided.');
    await audit(tx, ctx, {
      entityType: 'expense',
      entityId: id,
      action: d.approve ? 'expense.approved' : 'expense.rejected',
      reason: d.reason ?? null,
    });
    return tx.expense.findUniqueOrThrow({ where: { id }, include });
  });
  return toDto(row, await names([row.submittedBy, row.approvedBy]));
}
