import { getTranslations } from 'next-intl/server';
import type { AppNotification } from '@/features/jobs/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';
import {
  NotificationList,
  NotificationPreferences,
  type PreferenceRow,
} from './components/NotificationViews';

/** The notifications page, shared by the company console and the staff app. */
export async function NotificationsPage({ jobBase }: { jobBase: string }) {
  const me = await requireSession();
  const t = await getTranslations('notifications');
  const items = (await serverGet<AppNotification[]>('/notifications?limit=50')) ?? [];
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
      <NotificationList items={items} jobBase={jobBase} timeZone={me.activeTenant.timezone} />
    </div>
  );
}

/** "Which notifications do I get": the person's own settings. */
export async function NotificationSettings() {
  const t = await getTranslations('notifications');
  const prefs = (await serverGet<PreferenceRow[]>('/notifications/preferences')) ?? [];
  return (
    <section className="max-w-3xl space-y-3" aria-labelledby="notification-settings">
      <div>
        <h2 id="notification-settings" className="text-lg font-semibold">
          {t('settingsTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('settingsDescription')}</p>
      </div>
      <NotificationPreferences preferences={prefs} />
    </section>
  );
}
