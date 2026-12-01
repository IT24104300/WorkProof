import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';
import { MfaSettings } from '@/features/auth/components/MfaSettings';
import { SignOutEverywhere } from '@/features/auth/components/SignOutEverywhere';
import { requireSession } from '@/lib/require-session';

export const metadata: Metadata = { title: 'Account security' };

/** The signed-in person's own account: who they are and two-step sign-in. */
export default async function AccountPage() {
  const me = await requireSession();
  const t = await getTranslations('account');
  return (
    <div className="space-y-6">
      <PageHeader title={t('security')} description={`${me.user.name} · ${me.user.email}`} />
      <MfaSettings enabled={me.user.mfaEnabled} emailVerified={me.user.emailVerified} />
      <SignOutEverywhere />
    </div>
  );
}
