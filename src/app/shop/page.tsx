import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { AppShell } from '@/components/ecommerce/AppShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, buildCanonicalUrl } from '@/lib/seo/constants';
import { generateCategorySeo } from '@/lib/seo/engine';
import { buildBreadcrumbJsonLd, buildCollectionPageJsonLd } from '@/lib/seo/schema';

export const revalidate = 60;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; subcategory?: string; q?: string; sort?: string; page?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const hasFacetOrSearch = Boolean(sp.q || sp.sort || sp.subcategory || (sp.page && Number(sp.page) > 1));

  if (sp.category && !hasFacetOrSearch) {
    const cat = await db.category.findFirst({
      where: {
        OR: [
          { slug: { equals: sp.category, mode: 'insensitive' } },
          { name: { equals: sp.category, mode: 'insensitive' } },
        ],
      },
      include: { _count: { select: { products: true } } },
    });

    if (cat) {
      const seo = generateCategorySeo(cat, cat._count.products);
      return {
        title: seo.title,
        description: seo.description,
        alternates: { canonical: seo.canonicalUrl },
        robots: { index: true, follow: true },
        openGraph: { title: seo.title, description: seo.description, url: seo.canonicalUrl, siteName: SITE_NAME },
      };
    }
  }

  const title = sp.q
    ? `Search results for "${sp.q}" | ${SITE_NAME}`
    : `Shop All Luxury & Lifestyle Collections | ${SITE_NAME}`;
  const description =
    'Browse authentic fashion, watches, electronics, shoes, and accessories from verified sellers across Bangladesh at Lax Pixel.';
  const canonical = sp.category
    ? buildCanonicalUrl(`/category/${sp.category.toLowerCase()}`)
    : buildCanonicalUrl('/shop');

  return {
    title,
    description,
    alternates: { canonical },
    // Prevent indexing faceted, sorted, or internal search result URLs
    robots: { index: !hasFacetOrSearch, follow: true },
    openGraph: { title, description, url: canonical, siteName: SITE_NAME },
  };
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const sp = await searchParams;
  const [cats, prods] = await Promise.all([
    db.category.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { products: true } } } }),
    db.product.findMany({
      where: { active: { not: false } },
      orderBy: { createdAt: 'desc' },
      take: 48,
      include: { category: true },
    }),
  ]);

  const serializedCats = cats.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }));
  const serializedProds: any[] = prods.map((p) => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    seoUpdatedAt: p.seoUpdatedAt ? p.seoUpdatedAt.toISOString() : null,
    category: p.category ? { ...p.category, createdAt: p.category.createdAt.toISOString() } : undefined,
  }));

  const collectionJsonLd = buildCollectionPageJsonLd({
    name: `Shop Collections | ${SITE_NAME}`,
    description: 'Curated products across all categories at Lax Pixel.',
    url: buildCanonicalUrl('/shop'),
    products: prods,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'Home', url: buildCanonicalUrl('/') },
    { name: 'Shop', url: buildCanonicalUrl('/shop') },
  ]);

  return (
    <>
      <JsonLd data={[collectionJsonLd, breadcrumbJsonLd]} />
      <AppShell
        initialView="shop"
        initialCategories={serializedCats}
        initialProducts={serializedProds}
        initialCategorySlug={sp.category || ''}
      />
    </>
  );
}
