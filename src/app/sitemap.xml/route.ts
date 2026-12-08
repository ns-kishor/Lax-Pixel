import { NextResponse } from 'next/server';
import { SITE_URL } from '@/lib/seo/constants';

export const dynamic = 'force-dynamic';

export async function GET() {
  const now = new Date().toISOString();
  const sitemaps = [
    `${SITE_URL}/sitemap-products.xml`,
    `${SITE_URL}/sitemap-categories.xml`,
    `${SITE_URL}/sitemap-pages.xml`,
    `${SITE_URL}/sitemap-images.xml`,
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemaps
  .map(
    (loc) => `  <sitemap>
    <loc>${loc}</loc>
    <lastmod>${now}</lastmod>
  </sitemap>`
  )
  .join('\n')}
</sitemapindex>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
