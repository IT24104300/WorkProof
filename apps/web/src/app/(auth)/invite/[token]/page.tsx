import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AcceptInviteForm } from '@/features/auth/components/AcceptInviteForm';
import { AuthCard } from '@/features/auth/components/AuthCard';

export const metadata: Metadata = { title: 'Accept invitation' };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const t = await getTranslations('auth.invite');
  const { token } = await params;
  return (
    <AuthCard title={t('title')}>
      <AcceptInviteForm token={token} />
    </AuthCard>
  );
}
