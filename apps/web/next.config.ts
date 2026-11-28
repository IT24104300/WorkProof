import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source.
  transpilePackages: ['@workproof/shared'],
  // Lint runs once from the repo root (`pnpm lint`), not again inside `next build`.
  eslint: { ignoreDuringBuilds: true },
  poweredByHeader: false,
};

export default withNextIntl(nextConfig);
