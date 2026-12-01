import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthCard } from '@/features/auth/components/AuthCard';
import { RegisterForm } from '@/features/auth/components/RegisterForm';

export const metadata: Metadata = { title: 'Create a company account' };

export default async function RegisterPage() {
  const t = await getTranslations('auth.register');
  return (
    <AuthCard
      wide
      title={t('title')}
      subtitle={t('subtitle')}
      footer={
        <>
          {t('haveAccount')}{' '}
          <Link href="/login" className="font-medium text-primary hover:underline">
            {t('signIn')}
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
