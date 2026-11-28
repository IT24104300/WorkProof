import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'WorkProof',
    short_name: 'WorkProof',
    description: 'Every Job. Every Action. Every Proof.',
    start_url: '/staff',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0a6a8f',
    icons: [
      // Replace with 192/512 PNG + maskable icons before the pilot (plan: public/icons).
      { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
