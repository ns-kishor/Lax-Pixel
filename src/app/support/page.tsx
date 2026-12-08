import type { Metadata } from 'next';
import { AppShell } from '@/components/ecommerce/AppShell';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, buildCanonicalUrl } from '@/lib/seo/constants';
import { buildWebPageJsonLd } from '@/lib/seo/schema';

export const metadata: Metadata = {
  title: `Customer Support & Help Center | ${SITE_NAME}`,
  description:
    'Get customer support for orders, shipping, returns, and seller inquiries at Lax Pixel Bangladesh.',
  alternates: { canonical: buildCanonicalUrl('/support') },
  robots: { index: true, follow: true },
};

export default function SupportPage() {
  return (
    <>
      <JsonLd
        data={buildWebPageJsonLd({
          title: `Customer Support & Help Center | ${SITE_NAME}`,
          description:
            'Get customer support for orders, shipping, returns, and seller inquiries at Lax Pixel Bangladesh.',
          url: buildCanonicalUrl('/support'),
        })}
      />
      <AppShell initialView="support" />
    </>
  );
}
