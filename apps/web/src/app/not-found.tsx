import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold text-primary">404</p>
        <h1 className="mt-2 text-2xl font-semibold">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('body')}</p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-touch items-center rounded-md bg-primary px-4 font-medium text-primary-foreground hover:bg-primary/90"
        >
          {t('home')}
        </Link>
      </div>
    </main>
  );
}
