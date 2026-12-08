import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo/constants';

export default function robots(): MetadataRoute.Robots {
  const disallowPrivate = [
    '/api/',
    '/admin',
    '/admin/',
    '/seller',
    '/cart',
    '/checkout',
    '/account',
    '/orders',
    '/order/',
    '/auth',
    '/tracking',
    '/wishlist',
  ];

  return {
    rules: [
      {
        userAgent: 'Googlebot',
        allow: ['/', '/_next/static/', '/products/'],
        disallow: disallowPrivate,
      },
      {
        userAgent: 'Bingbot',
        allow: ['/', '/_next/static/', '/products/'],
        disallow: disallowPrivate,
      },
      {
        userAgent: '*',
        allow: ['/', '/_next/static/', '/products/'],
        disallow: disallowPrivate,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
