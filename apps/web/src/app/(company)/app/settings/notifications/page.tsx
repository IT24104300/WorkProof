import type { Metadata } from 'next';
import { NotificationSettings } from '@/features/notifications/pages';

export const metadata: Metadata = { title: 'Notification settings' };

/** Settings > Notifications (spec F9: /app/settings/notifications): each person's own choices. */
export default function Page() {
  return <NotificationSettings />;
}
