import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

export const metadata: Metadata = { title: 'Privacy' };

/**
 * Placeholder until the product owner supplies the reviewed legal text (spec §25:
 * Terms of Service and Privacy Policy are open decisions). The version users
 * accept is recorded from TERMS_VERSION / PRIVACY_VERSION in the API.
 */
export default async function LegalPage() {
  const t = await getTranslations('legal');
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{t('privacyTitle')}</h1>
      <p className="mt-4 text-sm text-muted-foreground">{t('draftNotice')}</p>
    </main>
  );
}
