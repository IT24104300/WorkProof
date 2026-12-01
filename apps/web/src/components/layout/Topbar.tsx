import { Bell, Plus } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { canAccess, type AccessContext } from '@workproof/shared';
import { AccountMenu } from '@/features/auth/components/AccountMenu';
import { getMe } from '@/lib/session';
import { GlobalSearch } from './GlobalSearch';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import { SURFACES, type Surface } from './nav-config';

export async function Topbar({ surface, access }: { surface: Surface; access: AccessContext }) {
  const t = await getTranslations('common');
  const { home, search } = SURFACES[surface];
  const me = await getMe();
  // Create-job stays one tap away from every company page (spec §5 navigation rules).
  const canCreateJob = surface === 'company' && canAccess({ permission: 'job.create' }, access);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
      <div className="md:hidden">
        <Logo href={home} />
      </div>
      {search && <GlobalSearch action={search} />}
      <div className="ml-auto flex items-center gap-1">
        {canCreateJob && (
          <Link
            href="/app/jobs/new"
            className="inline-flex h-touch items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus aria-hidden className="size-4" />
            <span className="hidden sm:inline">{t('newJob')}</span>
            <span className="sr-only sm:hidden">{t('newJob')}</span>
          </Link>
        )}
        <LanguageSwitcher />
        {/* F9 wires the notification bell. */}
        <button
          type="button"
          aria-label={t('notifications')}
          className="grid size-touch place-items-center rounded-md text-muted-foreground hover:bg-muted"
        >
          <Bell aria-hidden className="size-5" />
        </button>
        {me && (
          <AccountMenu
            name={me.user.name}
            email={me.user.email}
            company={me.activeTenant?.name ?? ''}
          />
        )}
      </div>
    </header>
  );
}
