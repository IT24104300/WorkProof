import type { Metadata } from 'next';
import { NotificationsPage } from '@/features/notifications/pages';

export const metadata: Metadata = { title: 'Notifications' };

/** The staff member's notifications (spec F9). */
export default function Page() {
  return <NotificationsPage jobBase="/staff/jobs" />;
}
