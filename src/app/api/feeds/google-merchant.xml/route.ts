import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { DEFAULT_CURRENCY, SITE_NAME, SITE_URL } from '@/lib/seo/constants';
import { stripFormatting } from '@/lib/seo/engine';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toAbsoluteUrl(img: string): string {
  const clean = String(img || '').trim();
  if (!clean || clean.startsWith('data:')) return `${SITE_URL}/products/hero.png`;
  if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
  return `${SITE_URL}${clean.startsWith('/') ? clean : `/${clean}`}`;
}

export async function GET() {
  const products = await db.product.findMany({
    where: { active: { not: false } },
    include: {
      category: { select: { name: true } },
      seller: {
        select: {
          name: true,
          sellerProfile: { select: { companyName: true } },
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  const itemsXml = products
    .map((p) => {
      const link = `${SITE_URL}/product/${p.slug}`;
      const imageLink = toAbsoluteUrl(p.image);
      const availability = p.stock > 0 ? 'in_stock' : 'out_of_stock';
      const brand = p.seller?.sellerProfile?.companyName || p.seller?.name || SITE_NAME;
      const desc = stripFormatting(p.description) || `${p.name} available at ${SITE_NAME}`;

      return `    <item>
      <g:id>${escapeXml(p.productCode || p.id)}</g:id>
      <g:title>${escapeXml(p.seoTitle || p.name)}</g:title>
      <g:description>${escapeXml(desc.slice(0, 4900))}</g:description>
      <g:link>${escapeXml(link)}</g:link>
      <g:image_link>${escapeXml(imageLink)}</g:image_link>
      <g:condition>new</g:condition>
      <g:availability>${availability}</g:availability>
      <g:price>${Number(p.price).toFixed(2)} ${DEFAULT_CURRENCY}</g:price>
      <g:brand>${escapeXml(brand)}</g:brand>
      ${p.category?.name ? `<g:product_type>${escapeXml(p.category.name)}</g:product_type>` : ''}
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>${escapeXml(SITE_NAME)} — Product Feed</title>
    <link>${SITE_URL}</link>
    <description>Official Google Shopping product feed for ${escapeXml(SITE_NAME)} Bangladesh.</description>
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
