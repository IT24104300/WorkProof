import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { ActivityView } from '../types';

/**
 * One activity entry: what happened, who, when, why, and any corrections added
 * later. Corrections sit beside the entry; the entry itself never changes.
 */
export function ActivityEntry({
  view: v,
  compact = false,
  className,
  children,
}: {
  view: ActivityView;
  /** The record sidebar: no request id or source. */
  compact?: boolean;
  className?: string;
  /** Extra controls, e.g. the "Add a correction" button in the full log. */
  children?: ReactNode;
}) {
  const t = useTranslations('activity');
  return (
    <li className={cn('text-sm', className)} data-testid="activity-entry">
      <p
        className={
          v.isCorrection ? 'font-medium text-amber-800 dark:text-amber-300' : 'font-medium'
        }
      >
        {v.summary}
        {v.corrections.length > 0 && (
          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
            {t('corrected')}
          </span>
        )}
      </p>
      {v.details.map((d) => (
        <p key={d} className="text-muted-foreground">
          {d}
        </p>
      ))}
      {v.reason && <p className="text-muted-foreground">{t('reason', { reason: v.reason })}</p>}
      <p className="text-xs text-muted-foreground">
        {v.who} · <time dateTime={v.iso}>{v.when}</time>
        {!compact && v.source !== 'user' && <> · {t(`source.${v.source}`)}</>}
        {!compact && v.requestId && <> · {t('requestId', { id: v.requestId })}</>}
      </p>
      {v.corrections.map((c) => (
        <p
          key={c.id}
          className="mt-1 border-l-2 border-amber-400 pl-2 text-xs text-amber-900 dark:text-amber-200"
        >
          {t('correctionBy', { name: c.who, when: c.when, reason: c.reason })}
        </p>
      ))}
      {children}
    </li>
  );
}
