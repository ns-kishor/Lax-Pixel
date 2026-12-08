import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { AppShell } from '@/components/ecommerce/AppShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, buildCanonicalUrl } from '@/lib/seo/constants';
import { generateCategorySeo } from '@/lib/seo/engine';
import { buildBreadcrumbJsonLd, buildCollectionPageJsonLd } from '@/lib/seo/schema';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = await db.category.findFirst({
    where: {
      OR: [
        { slug: { equals: slug, mode: 'insensitive' } },
        { name: { equals: slug, mode: 'insensitive' } },
      ],
    },
    include: { _count: { select: { products: true } } },
  });

  if (!cat) {
    return {
      title: `Category Not Found | ${SITE_NAME}`,
      robots: { index: false, follow: true },
    };
  }

  const seo = generateCategorySeo(cat, cat._count.products);
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: seo.canonicalUrl },
    robots: { index: true, follow: true },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: seo.canonicalUrl,
      siteName: SITE_NAME,
      type: 'website',
    },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cat = await db.category.findFirst({
    where: {
      OR: [
        { slug: { equals: slug, mode: 'insensitive' } },
        { name: { equals: slug, mode: 'insensitive' } },
      ],
    },
    include: { _count: { select: { products: true } } },
  });

  if (!cat) {
    notFound();
  }

  const [cats, prods] = await Promise.all([
    db.category.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { products: true } } } }),
    db.product.findMany({
      where: { categoryId: cat.id, active: { not: false } },
      orderBy: { createdAt: 'desc' },
      take: 48,
      include: { category: true },
    }),
  ]);

  const seo = generateCategorySeo(cat, cat._count.products);
  const collectionJsonLd = buildCollectionPageJsonLd({
    name: seo.h1,
    description: seo.description,
    url: seo.canonicalUrl,
    products: prods,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'Home', url: buildCanonicalUrl('/') },
    { name: 'Shop', url: buildCanonicalUrl('/shop') },
    { name: cat.name, url: seo.canonicalUrl },
  ]);

  const serializedCats = cats.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }));
  const serializedProds: any[] = prods.map((p) => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    seoUpdatedAt: p.seoUpdatedAt ? p.seoUpdatedAt.toISOString() : null,
    category: p.category ? { ...p.category, createdAt: p.category.createdAt.toISOString() } : undefined,
  }));

  return (
    <>
      <JsonLd data={[collectionJsonLd, breadcrumbJsonLd]} />
      <AppShell
        initialView="shop"
        initialCategories={serializedCats}
        initialProducts={serializedProds}
        initialCategorySlug={cat.slug}
      />
      <noscript>
        <section className="max-w-4xl mx-auto p-6">
          <h1>{seo.h1}</h1>
          <p>{seo.intro}</p>
          <ul>
            {prods.map((p) => (
              <li key={p.id}>
                <a href={`/product/${p.slug}`}>{p.name} — ৳{p.price}</a>
              </li>
            ))}
          </ul>
        </section>
      </noscript>
    </>
  );
}
