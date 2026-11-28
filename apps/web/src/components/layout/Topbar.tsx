import { Bell, CircleUser } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';

export async function Topbar({ homeHref }: { homeHref: string }) {
  const t = await getTranslations('common');

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
      <div className="md:hidden">
        <Logo href={homeHref} />
      </div>
      <div className="ml-auto flex items-center gap-1">
        <LanguageSwitcher />
        {/* F9 wires the notification bell; F1 wires the account menu. */}
        <button
          type="button"
          aria-label={t('notifications')}
          className="grid size-touch place-items-center rounded-md text-muted-foreground hover:bg-muted"
        >
          <Bell aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          aria-label={t('account')}
          className="grid size-touch place-items-center rounded-md text-muted-foreground hover:bg-muted"
        >
          <CircleUser aria-hidden className="size-5" />
        </button>
      </div>
    </header>
  );
}
