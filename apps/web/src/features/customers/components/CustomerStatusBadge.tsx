import { Archive, CheckCircle2, ShieldOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

/** Active / Archived / Anonymised, with icon and word (never colour alone). */
export function CustomerStatusBadge({
  status,
  anonymized,
}: {
  status: 'ACTIVE' | 'INACTIVE';
  anonymized: boolean;
}) {
  const t = useTranslations('customers.status');
  const key = anonymized ? 'ANONYMIZED' : status;
  const Icon = anonymized ? ShieldOff : status === 'ACTIVE' ? CheckCircle2 : Archive;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        key === 'ACTIVE' ? 'bg-success/15 text-foreground' : 'bg-muted text-muted-foreground',
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {t(key)}
    </span>
  );
}
