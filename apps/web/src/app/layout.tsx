import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { ServiceWorkerRegister } from '@/components/shared/ServiceWorkerRegister';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'WorkProof', template: '%s · WorkProof' },
  description: 'Every Job. Every Action. Every Proof.',
  applicationName: 'WorkProof',
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: { capable: true, title: 'WorkProof', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#0a6a8f',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body className="min-h-dvh">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
