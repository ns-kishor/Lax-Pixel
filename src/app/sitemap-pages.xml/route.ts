import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { SITE_URL, STATIC_PAGES_SEO } from '@/lib/seo/constants';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const now = new Date().toISOString();
  const staticSlugs = Object.keys(STATIC_PAGES_SEO);

  const approvedSellers = await db.sellerProfile.findMany({
    where: { approved: true, user: { banned: false } },
    select: { companyName: true, sellerCode: true, userId: true, updatedAt: true },
  });

  const sellerUrls = approvedSellers.map((s) => {
    const slug = (s.companyName || 'store')
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '');
    const path = s.sellerCode ? `/${slug}/${s.sellerCode}` : `/store/${s.userId}`;
    return { loc: `${SITE_URL}${path}`, lastmod: s.updatedAt.toISOString(), priority: '0.6' };
  });

  const staticUrls = [
    { loc: SITE_URL, lastmod: now, priority: '1.0' },
    { loc: `${SITE_URL}/support`, lastmod: now, priority: '0.7' },
    ...staticSlugs.map((slug) => ({
      loc: `${SITE_URL}/page/${slug}`,
      lastmod: now,
      priority: '0.6',
    })),
    ...sellerUrls,
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticUrls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200',
    },
  });
}
