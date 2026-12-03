import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { Invoice, Quote } from '../types';

const TONE: Record<string, string> = {
  DRAFT: 'bg-muted text-muted-foreground',
  SENT: 'bg-accent text-accent-foreground',
  ISSUED: 'bg-accent text-accent-foreground',
  ACCEPTED: 'bg-success/15',
  PAID: 'bg-success/15',
  CONVERTED: 'bg-success/15',
  PARTIALLY_PAID: 'bg-warning/15',
  OVERDUE: 'bg-destructive/10 text-destructive',
  REJECTED: 'bg-destructive/10 text-destructive',
  EXPIRED: 'bg-muted text-muted-foreground',
  VOID: 'bg-muted text-muted-foreground line-through',
  SUBMITTED: 'bg-accent text-accent-foreground',
  APPROVED: 'bg-success/15',
};

/** A status pill with its words: colour is never the only signal. */
export function FinanceStatus({ status }: { status: string }) {
  const t = useTranslations('finance.status');
  return (
    <span
      data-testid="finance-status"
      className={cn(
        'inline-flex rounded-full px-2.5 py-1 text-xs font-medium',
        TONE[status] ?? 'bg-muted',
      )}
    >
      {t(status)}
    </span>
  );
}

/** Lines, tax and totals of a quote or invoice (spec §5 invoice detail). */
export function DocumentView({ doc }: { doc: Quote | Invoice }) {
  const t = useTranslations('finance.lines');
  const invoice = 'balanceDue' in doc ? doc : null;
  return (
    <div className="space-y-3">
      {/* Focusable so keyboard users can scroll a wide table on a phone. */}
      <div className="overflow-x-auto" role="region" aria-label={t('title')} tabIndex={0}>
        <table className="w-full text-sm">
          <caption className="sr-only">{t('title')}</caption>
          <thead>
            <tr className="border-b text-left">
              <th scope="col" className="py-2 pr-2">
                {t('item')}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t('quantity')}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t('unitPrice')}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t('discount')}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t('tax')}
              </th>
              <th scope="col" className="py-2 pl-2 text-right">
                {t('amount')}
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {doc.lines.map((l) => (
              <tr key={l.id} className="border-b">
                <td className="py-2 pr-2">{l.description}</td>
                <td className="px-2 py-2 text-right">{l.quantity}</td>
                <td className="px-2 py-2 text-right">{l.unitPrice}</td>
                <td className="px-2 py-2 text-right">
                  {Number(l.discountPercent) ? `${l.discountPercent}%` : '—'}
                </td>
                <td className="px-2 py-2 text-right">
                  {Number(l.taxRate) ? `${l.taxRate}%` : '—'}
                </td>
                <td className="py-2 pl-2 text-right">{l.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="ml-auto grid max-w-xs grid-cols-2 gap-1 text-sm tabular-nums">
        <dt>{t('subtotal')}</dt>
        <dd className="text-right">{doc.subtotal}</dd>
        <dt>{t('discountTotal')}</dt>
        <dd className="text-right">−{doc.discountTotal}</dd>
        <dt>{t('taxTotal')}</dt>
        <dd className="text-right">{doc.taxTotal}</dd>
        <dt className="font-semibold">{t('total')}</dt>
        <dd className="text-right font-semibold">
          {doc.total} {doc.currency}
        </dd>
        {invoice && (
          <>
            <dt>{t('paid')}</dt>
            <dd className="text-right">{invoice.amountPaid}</dd>
            <dt className="font-semibold">{t('balance')}</dt>
            <dd className="text-right font-semibold" data-testid="balance-due">
              {invoice.balanceDue} {doc.currency}
            </dd>
          </>
        )}
      </dl>
      {doc.terms && (
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">{doc.terms}</p>
      )}
    </div>
  );
}

export function DocumentList({
  docs,
  base,
}: {
  docs: (Quote | Invoice)[];
  base: '/app/quotes' | '/app/invoices';
}) {
  const t = useTranslations('finance');
  if (docs.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        {t('empty')}
      </p>
    );
  }
  return (
    <ul className="divide-y rounded-lg border">
      {docs.map((d) => (
        <li key={d.id}>
          <Link
            href={`${base}/${d.id}`}
            className="flex flex-wrap items-center gap-3 p-4 hover:bg-muted/50"
          >
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {d.number ?? t('draft')} · {d.customer.name}
              </p>
              <p className="text-sm text-muted-foreground tabular-nums">
                {d.total} {d.currency}
                {'balanceDue' in d && d.status !== 'DRAFT'
                  ? ` · ${t('balanceShort', { amount: d.balanceDue })}`
                  : ''}
              </p>
            </div>
            <FinanceStatus status={d.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
