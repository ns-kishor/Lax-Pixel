import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { db } from '@/lib/db';
import { AppShell } from '@/components/ecommerce/AppShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, buildCanonicalUrl } from '@/lib/seo/constants';
import { parseUrl } from '@/lib/navigator';

const PRIVATE_VIEWS = new Set([
  'cart',
  'checkout',
  'orders',
  'order-detail',
  'auth',
  'tracking',
  'account',
  'wishlist',
  'seller-dashboard',
  'admin-login',
  'admin',
]);

async function resolveApprovedSeller(identifier: string) {
  const seller = await db.user.findFirst({
    where: {
      role: 'SELLER',
      banned: false,
      sellerProfile: { approved: true },
      OR: [
        { id: identifier },
        { sellerProfile: { id: identifier } },
        { sellerProfile: { sellerCode: identifier } },
      ],
    },
    select: {
      id: true,
      name: true,
      sellerProfile: {
        select: {
          companyName: true,
          description: true,
          sellerCode: true,
          approved: true,
          logo: true,
        },
      },
    },
  });
  return seller;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const pathname = `/${slug.join('/')}`;
  const parsed = parseUrl(pathname, '');

  if (PRIVATE_VIEWS.has(parsed.view)) {
    return {
      title: `${SITE_NAME} — Account & Store Operations`,
      robots: { index: false, follow: false },
    };
  }

  if (parsed.view === 'seller-store' && parsed.params.id) {
    const seller = await resolveApprovedSeller(parsed.params.id);
    if (!seller || !seller.sellerProfile) {
      return {
        title: `Store Not Found | ${SITE_NAME}`,
        robots: { index: false, follow: false },
      };
    }

    const storeName = seller.sellerProfile.companyName || seller.name;
    const storeSlug = storeName
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '');
    const canonical = seller.sellerProfile.sellerCode
      ? buildCanonicalUrl(`/${storeSlug}/${seller.sellerProfile.sellerCode}`)
      : buildCanonicalUrl(`/store/${seller.id}`);

    const title = `${storeName} Official Store | ${SITE_NAME}`;
    const description =
      seller.sellerProfile.description?.trim().slice(0, 158) ||
      `Shop verified products from ${storeName} on Lax Pixel Bangladesh.`;

    return {
      title,
      description,
      alternates: { canonical },
      robots: { index: true, follow: true },
      openGraph: { title, description, url: canonical, siteName: SITE_NAME },
    };
  }

  return {
    title: `Page Not Found | ${SITE_NAME}`,
    robots: { index: false, follow: true },
  };
}

export default async function CatchAllPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const pathname = `/${slug.join('/')}`;

  // Check SeoRedirect table for 301 permanent redirects
  const redirectRule = await db.seoRedirect.findUnique({
    where: { sourcePath: pathname },
  });
  if (redirectRule) {
    permanentRedirect(redirectRule.destinationPath);
  }

  const parsed = parseUrl(pathname, '');

  if (PRIVATE_VIEWS.has(parsed.view)) {
    return <AppShell initialView={parsed.view} />;
  }

  if (parsed.view === 'seller-store' && parsed.params.id) {
    const seller = await resolveApprovedSeller(parsed.params.id);
    if (!seller || !seller.sellerProfile) {
      notFound();
    }

    const storeName = seller.sellerProfile.companyName || seller.name;
    const storeJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: storeName,
      description: seller.sellerProfile.description || `${storeName} on ${SITE_NAME}`,
      url: buildCanonicalUrl(pathname),
    };

    return (
      <>
        <JsonLd data={storeJsonLd} />
        <AppShell initialView="seller-store" initialSellerId={parsed.params.id} />
      </>
    );
  }

  // Real HTTP 404 for unknown URLs instead of soft-404 homepage
  notFound();
}
