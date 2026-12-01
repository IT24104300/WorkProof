import { CheckCircle2, CircleSlash, PauseCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { MemberStatus } from '../types';

const LOOK = {
  ACTIVE: { icon: CheckCircle2, className: 'bg-success/15 text-foreground' },
  SUSPENDED: { icon: PauseCircle, className: 'bg-warning/15 text-foreground' },
  DEACTIVATED: { icon: CircleSlash, className: 'bg-muted text-muted-foreground' },
} as const;

/** User state with icon and word, never colour alone (spec §10). */
export function MemberStatusBadge({ status }: { status: MemberStatus }) {
  const t = useTranslations('status.user');
  const { icon: Icon, className } = LOOK[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {t(status)}
    </span>
  );
}
