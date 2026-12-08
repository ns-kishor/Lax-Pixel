/**
 * Centralized SEO Constants & Domain Configuration for Lax Pixel
 * Production Domain: https://lax-pixel.live
 */

export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL &&
  !process.env.NEXT_PUBLIC_APP_URL.includes('localhost') &&
  !process.env.NEXT_PUBLIC_APP_URL.includes('vercel.app')
    ? process.env.NEXT_PUBLIC_APP_URL
    : 'https://lax-pixel.live'
).replace(/\/+$/, '');

export const SITE_NAME = 'Lax Pixel';
export const SITE_TAGLINE = 'Luxury Redefined';
export const DEFAULT_CURRENCY = 'BDT';
export const DEFAULT_LOCALE = 'en_US';
export const DEFAULT_OG_IMAGE = '/White mood.png';
export const DEFAULT_PRODUCT_IMAGE = '/products/hero.png';

/**
 * Private / low-value routes that must NEVER be indexed by search engines.
 */
export const NOINDEX_PATHS = [
  '/cart',
  '/checkout',
  '/orders',
  '/order',
  '/auth',
  '/tracking',
  '/account',
  '/wishlist',
  '/seller',
  '/admin',
  '/api',
];

/**
 * Valid static content page slugs and their SEO metadata.
 */
export const STATIC_PAGES_SEO: Record<
  string,
  { title: string; description: string; h1: string }
> = {
  about: {
    title: 'About Lax Pixel — Curated Luxury & Lifestyle Marketplace',
    description:
      'Discover Lax Pixel, Bangladesh’s curated multi-vendor marketplace for authentic fashion, watches, electronics, and luxury lifestyle essentials.',
    h1: 'About Lax Pixel',
  },
  faq: {
    title: 'Frequently Asked Questions | Lax Pixel',
    description:
      'Find answers on ordering, express shipping across Bangladesh, order tracking, returns, and becoming a verified seller at Lax Pixel.',
    h1: 'Frequently Asked Questions',
  },
  returns: {
    title: 'Returns & Exchanges Policy | Lax Pixel',
    description:
      'Read Lax Pixel’s 30-day return and exchange policy, eligibility criteria, and fast refund process for online purchases.',
    h1: 'Returns & Exchanges',
  },
  privacy: {
    title: 'Privacy Policy | Lax Pixel',
    description:
      'Learn how Lax Pixel collects, protects, and manages your personal data with SSL/TLS encryption and strict privacy standards.',
    h1: 'Privacy Policy',
  },
  terms: {
    title: 'Terms of Service | Lax Pixel',
    description:
      'Review the Terms of Service governing shopping, verified multi-vendor listings, and marketplace usage on Lax Pixel.',
    h1: 'Terms of Service',
  },
  contact: {
    title: 'Contact Us | Lax Pixel Customer Support',
    description:
      'Get in touch with Lax Pixel customer care in Bangladesh for order assistance, seller inquiries, and partnership support.',
    h1: 'Contact Lax Pixel',
  },
};

export function buildCanonicalUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (cleanPath === '/') return SITE_URL;
  return `${SITE_URL}${cleanPath.replace(/\/+$/, '')}`;
}
