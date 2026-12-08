import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { db } from '@/lib/db';
import { AppShell } from '@/components/ecommerce/AppShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, SITE_URL, buildCanonicalUrl } from '@/lib/seo/constants';
import { buildProductImageAlt, buildProductMetaDescription, buildProductSeoTitle } from '@/lib/seo/engine';
import { buildBreadcrumbJsonLd, buildProductJsonLd } from '@/lib/seo/schema';

export const revalidate = 60;

async function resolveProduct(slugOrId: string) {
  const decoded = decodeURIComponent(slugOrId).trim();
  const product = await db.product.findFirst({
    where: {
      OR: [{ slug: decoded }, { id: decoded }],
    },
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
              whatsapp: true,
              phone: true,
              email: true,
            },
          },
        },
      },
      reviews: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { user: { select: { name: true } } },
      },
    },
  });
  return { product, decoded };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { product } = await resolveProduct(id);

  if (!product || product.active === false) {
    return {
      title: `Product Not Found | ${SITE_NAME}`,
      robots: { index: false, follow: false },
    };
  }

  const title = product.seoTitle?.trim() || buildProductSeoTitle(product.name, product.category?.name);
  const description = product.seoDescription?.trim() || buildProductMetaDescription(product);
  const canonical = product.canonicalUrl?.trim() || buildCanonicalUrl(`/product/${product.slug}`);
  const imgUrl = product.image?.startsWith('http')
    ? product.image
    : `${SITE_URL}${product.image?.startsWith('/') ? product.image : `/${product.image || 'products/hero.png'}`}`;

  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: 'website',
      images: [{ url: imgUrl, alt: product.imageAlt || buildProductImageAlt(product) }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imgUrl],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { product, decoded } = await resolveProduct(id);

  if (!product) {
    // Check 301 redirect table for moved product slugs
    const redirectRecord = await db.seoRedirect.findUnique({
      where: { sourcePath: `/product/${decoded}` },
    });
    if (redirectRecord) {
      permanentRedirect(redirectRecord.destinationPath);
    }
    notFound();
  }

  // If archived/disabled, return 404 so removed products are de-indexed cleanly
  if (product.active === false) {
    notFound();
  }

  // Canonicalize legacy CUID URLs (/product/cmti...) -> /product/<slug> with 301
  if (decoded === product.id && product.slug && product.slug !== product.id) {
    permanentRedirect(`/product/${product.slug}`);
  }

  const productJsonLd = buildProductJsonLd(product, product.reviews);
  const breadcrumbItems = [
    { name: 'Home', url: buildCanonicalUrl('/') },
    ...(product.category
      ? [{ name: product.category.name, url: buildCanonicalUrl(`/category/${product.category.slug}`) }]
      : []),
    { name: product.name, url: buildCanonicalUrl(`/product/${product.slug}`) },
  ];

  const serializedProduct: any = {
    ...product,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
    seoUpdatedAt: product.seoUpdatedAt ? product.seoUpdatedAt.toISOString() : null,
    category: product.category
      ? { ...product.category, createdAt: product.category.createdAt.toISOString() }
      : undefined,
  };

  return (
    <>
      <JsonLd data={[productJsonLd, buildBreadcrumbJsonLd(breadcrumbItems)]} />
      <AppShell initialView="product" initialProduct={serializedProduct} />
      {/* Crawlable semantic product summary for search engines & AI crawlers */}
      <noscript>
        <article className="max-w-4xl mx-auto p-6">
          <h1>{product.name}</h1>
          <p>{product.description}</p>
          <p>Price: BDT {product.price}</p>
          <p>Availability: {product.stock > 0 ? 'In Stock' : 'Out of Stock'}</p>
        </article>
      </noscript>
    </>
  );
}
