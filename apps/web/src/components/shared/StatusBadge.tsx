import {
  Archive,
  Ban,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Clock,
  Hourglass,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Send,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { JobStatus } from '@workproof/shared';
import { cn } from '@/lib/utils';

type Tone = 'neutral' | 'info' | 'progress' | 'attention' | 'success' | 'danger';

const TONE_CLASS: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground',
  info: 'bg-accent text-accent-foreground',
  progress: 'bg-primary/10 text-primary',
  attention: 'bg-warning/15 text-foreground',
  success: 'bg-success/15 text-foreground',
  danger: 'bg-destructive/10 text-destructive',
};

/** Every status has its own icon AND its text label: colour is never the only signal. */
const JOB: Record<JobStatus, { icon: LucideIcon; tone: Tone }> = {
  DRAFT: { icon: CircleDashed, tone: 'neutral' },
  SCHEDULED: { icon: Clock, tone: 'info' },
  ASSIGNED: { icon: UserCheck, tone: 'info' },
  ACCEPTED: { icon: CircleDot, tone: 'info' },
  IN_PROGRESS: { icon: PlayCircle, tone: 'progress' },
  ON_HOLD: { icon: PauseCircle, tone: 'attention' },
  SUBMITTED: { icon: Send, tone: 'progress' },
  AWAITING_APPROVAL: { icon: Hourglass, tone: 'attention' },
  REWORK_REQUIRED: { icon: RotateCcw, tone: 'danger' },
  COMPLETED: { icon: CheckCircle2, tone: 'success' },
  CANCELLED: { icon: Ban, tone: 'neutral' },
  ARCHIVED: { icon: Archive, tone: 'neutral' },
};

/** Job status pill. Quote and invoice badges reuse the same pattern in F12. */
/** Works in server and client components alike. */
export function JobStatusBadge({ status }: { status: JobStatus }) {
  const t = useTranslations('status.job');
  const { icon: Icon, tone } = JOB[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        TONE_CLASS[tone],
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {t(status)}
    </span>
  );
}
