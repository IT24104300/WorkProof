import type { Metadata } from 'next';
import { NotificationsPage } from '@/features/notifications/pages';

export const metadata: Metadata = { title: 'Notifications' };

/** The signed-in person's notifications (spec F9). */
export default function Page() {
  return <NotificationsPage jobBase="/app/jobs" />;
}
