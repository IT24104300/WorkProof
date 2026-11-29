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
    // PNGs are drawn by scripts/generate-icons.mjs from the same design as icon.svg.
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
