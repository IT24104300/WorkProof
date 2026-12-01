import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AuthCard } from '@/features/auth/components/AuthCard';
import { VerifyEmailStatus } from '@/features/auth/components/PasswordForms';

export const metadata: Metadata = { title: 'Confirm your email' };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const t = await getTranslations('auth.verify');
  const { token = '' } = await searchParams;
  return (
    <AuthCard title={t('title')}>
      <VerifyEmailStatus token={token} />
    </AuthCard>
  );
}
