import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppShell } from '@/components/ecommerce/AppShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, STATIC_PAGES_SEO, buildCanonicalUrl } from '@/lib/seo/constants';
import { buildBreadcrumbJsonLd, buildWebPageJsonLd } from '@/lib/seo/schema';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const pageSeo = STATIC_PAGES_SEO[slug.toLowerCase()];

  if (!pageSeo) {
    return {
      title: `Page Not Found | ${SITE_NAME}`,
      robots: { index: false, follow: true },
    };
  }

  const canonical = buildCanonicalUrl(`/page/${slug.toLowerCase()}`);
  return {
    title: pageSeo.title,
    description: pageSeo.description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      title: pageSeo.title,
      description: pageSeo.description,
      url: canonical,
      siteName: SITE_NAME,
      type: 'website',
    },
  };
}

export default async function StaticContentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cleanSlug = slug.toLowerCase();
  const pageSeo = STATIC_PAGES_SEO[cleanSlug];

  if (!pageSeo) {
    notFound();
  }

  const canonical = buildCanonicalUrl(`/page/${cleanSlug}`);
  const webPageJsonLd = buildWebPageJsonLd({
    title: pageSeo.title,
    description: pageSeo.description,
    url: canonical,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'Home', url: buildCanonicalUrl('/') },
    { name: pageSeo.h1, url: canonical },
  ]);

  return (
    <>
      <JsonLd data={[webPageJsonLd, breadcrumbJsonLd]} />
      <AppShell initialView="content" />
    </>
  );
}
