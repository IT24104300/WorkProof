import { Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Empty state (spec §10): says what is missing and offers the next step. */
export function EmptyState({
  title,
  body,
  icon: Icon = Inbox,
  action,
  headingLevel = 2,
}: {
  title: string;
  body?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  headingLevel?: 1 | 2 | 3;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className="grid place-items-center rounded-lg border border-dashed px-6 py-12 text-center">
      <Icon aria-hidden className="size-8 text-muted-foreground" />
      <Heading className="mt-3 text-base font-semibold">{title}</Heading>
      {body && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
