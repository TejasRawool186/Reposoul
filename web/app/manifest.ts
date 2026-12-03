import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'REPOSOUL — Open Source Resurrection Workbench',
    short_name: 'REPOSOUL',
    description:
      'Give abandoned software a second life. Discover abandoned repositories, investigate their condition, generate revival blueprints, and rebuild them with Kiro IDE.',
    start_url: '/',
    display: 'standalone',
    background_color: '#08080A',
    theme_color: '#FF8A00',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}

