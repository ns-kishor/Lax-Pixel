import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { AppShell } from '@/components/ecommerce/AppShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, SITE_URL, buildCanonicalUrl } from '@/lib/seo/constants';
import { buildHomepageJsonLd } from '@/lib/seo/schema';

export const revalidate = 60;

export const metadata: Metadata = {
  title: `${SITE_NAME} — Curated Luxury & Lifestyle Marketplace Bangladesh`,
  description:
    'Shop authentic luxury watches, fashion, shoes, electronics, and lifestyle essentials from verified sellers at Lax Pixel. Express delivery across Bangladesh.',
  alternates: {
    canonical: buildCanonicalUrl('/'),
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: `${SITE_NAME} — Curated Luxury & Lifestyle Marketplace`,
    description:
      'Shop authentic luxury watches, fashion, shoes, electronics, and lifestyle essentials from verified sellers at Lax Pixel.',
    url: SITE_URL,
    siteName: SITE_NAME,
    type: 'website',
  },
};

export default async function HomePage() {
  let categories: any[] = [];
  let products: any[] = [];

  try {
    const [cats, prods] = await Promise.all([
      db.category.findMany({
        orderBy: { name: 'asc' },
        include: { _count: { select: { products: true } } },
      }),
      db.product.findMany({
        where: { active: { not: false } },
        orderBy: { createdAt: 'desc' },
        take: 40,
        include: {
          category: true,
          specs: { orderBy: { sortOrder: 'asc' } },
          seller: {
            select: {
              id: true,
              name: true,
              sellerProfile: {
                select: {
                  id: true,
                  companyName: true,
                  logo: true,
                  rating: true,
                  totalSales: true,
                  approved: true,
                },
              },
            },
          },
        },
      }),
    ]);

    categories = cats.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }));
    products = prods.map((p) => ({
      ...p,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      seoUpdatedAt: p.seoUpdatedAt ? p.seoUpdatedAt.toISOString() : null,
      category: p.category
        ? { ...p.category, createdAt: p.category.createdAt.toISOString() }
        : undefined,
    }));
  } catch (err) {
    console.error('SSR Home fetch error:', err);
  }

  return (
    <>
      <JsonLd data={buildHomepageJsonLd()} />
      <AppShell
        initialView="home"
        initialCategories={categories}
        initialProducts={products}
      />
      {/* Semantic crawlable navigation index for search engines */}
      <noscript>
        <div className="max-w-4xl mx-auto p-6">
          <h1>Lax Pixel — Luxury & Lifestyle Marketplace</h1>
          <nav aria-label="Categories">
            <ul>
              {categories.map((c) => (
                <li key={c.id}>
                  <a href={`/category/${c.slug}`}>{c.name}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </noscript>
    </>
  );
}
