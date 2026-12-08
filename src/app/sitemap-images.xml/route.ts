import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { SITE_URL } from '@/lib/seo/constants';
import { buildProductImageAlt } from '@/lib/seo/engine';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toAbsoluteUrl(img: string): string | null {
  const clean = String(img || '').trim();
  if (!clean || clean.startsWith('data:')) return null;
  if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
  return `${SITE_URL}${clean.startsWith('/') ? clean : `/${clean}`}`;
}

export async function GET() {
  const products = await db.product.findMany({
    where: { active: { not: false } },
    select: {
      id: true,
      name: true,
      slug: true,
      image: true,
      images: true,
      imageAlt: true,
      subcategory: true,
      colors: true,
      category: { select: { name: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 25000,
  });

  const entries = products
    .map((p) => {
      const imgs: string[] = [];
      const primary = toAbsoluteUrl(p.image);
      if (primary) imgs.push(primary);
      if (p.images) {
        for (const raw of p.images.split(',').map((s) => s.trim()).filter(Boolean)) {
          const abs = toAbsoluteUrl(raw);
          if (abs && !imgs.includes(abs)) imgs.push(abs);
        }
      }
      if (imgs.length === 0) return '';

      const caption = p.imageAlt?.trim() || buildProductImageAlt({ ...p, price: 0 });
      return `  <url>
    <loc>${escapeXml(`${SITE_URL}/product/${p.slug}`)}</loc>
${imgs
  .slice(0, 10)
  .map(
    (img) => `    <image:image>
      <image:loc>${escapeXml(img)}</image:loc>
      <image:title>${escapeXml(p.name)}</image:title>
      <image:caption>${escapeXml(caption)}</image:caption>
    </image:image>`
  )
  .join('\n')}
  </url>`;
    })
    .filter(Boolean);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200',
    },
  });
}
