import { DEFAULT_CURRENCY, SITE_NAME, SITE_URL, buildCanonicalUrl } from './constants';
import { buildProductImageAlt, stripFormatting } from './engine';

export function buildHomepageJsonLd() {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/White%20mood.png`,
      sameAs: [
        'https://facebook.com/laxpixel',
        'https://instagram.com/laxpixel',
        'https://youtube.com/@laxpixel',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_URL,
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_URL}/shop?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ];
}

export function buildBreadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildWebPageJsonLd(opts: {
  title: string;
  description: string;
  url: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: opts.title,
    description: opts.description,
    url: opts.url,
    isPartOf: {
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_URL,
    },
  };
}

export function buildCollectionPageJsonLd(opts: {
  name: string;
  description: string;
  url: string;
  products: { name: string; slug: string; image?: string | null; price: number }[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: opts.name,
    description: opts.description,
    url: opts.url,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: opts.products.length,
      itemListElement: opts.products.slice(0, 24).map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: buildCanonicalUrl(`/product/${p.slug}`),
        name: p.name,
      })),
    },
  };
}

function toAbsoluteImageUrl(img: string): string {
  const clean = String(img || '').trim();
  if (!clean) return `${SITE_URL}/products/hero.png`;
  if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
  if (clean.startsWith('data:')) return `${SITE_URL}/products/hero.png`;
  return `${SITE_URL}${clean.startsWith('/') ? clean : `/${clean}`}`;
}

export function buildProductJsonLd(
  product: {
    id: string;
    name: string;
    slug: string;
    description: string;
    price: number;
    comparePrice?: number | null;
    image: string;
    images?: string | null;
    stock: number;
    rating?: number;
    reviewCount?: number;
    productCode?: string | null;
    category?: { name: string; slug: string } | null;
    seller?: {
      name?: string | null;
      sellerProfile?: { companyName?: string | null; approved?: boolean } | null;
    } | null;
  },
  reviews?: {
    rating: number;
    comment: string;
    title?: string | null;
    createdAt: Date | string;
    user?: { name?: string | null } | null;
  }[]
) {
  const productUrl = buildCanonicalUrl(`/product/${product.slug}`);
  const imageUrls: string[] = [];
  if (product.image) imageUrls.push(toAbsoluteImageUrl(product.image));
  if (product.images) {
    for (const img of product.images.split(',').map((s) => s.trim()).filter(Boolean)) {
      const abs = toAbsoluteImageUrl(img);
      if (!imageUrls.includes(abs)) imageUrls.push(abs);
    }
  }
  if (imageUrls.length === 0) imageUrls.push(`${SITE_URL}/products/hero.png`);

  const brandName = product.seller?.sellerProfile?.companyName || product.seller?.name || SITE_NAME;

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: stripFormatting(product.description) || buildProductImageAlt(product),
    image: imageUrls,
    sku: product.productCode || product.id,
    url: productUrl,
    brand: {
      '@type': 'Brand',
      name: brandName,
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: DEFAULT_CURRENCY,
      price: Number(product.price) || 0,
      availability:
        product.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: brandName,
      },
    },
  };

  if (product.category?.name) {
    schema.category = product.category.name;
  }

  // Only include AggregateRating and Review when genuine reviews exist
  const genuineReviews = Array.isArray(reviews) ? reviews : [];
  if (genuineReviews.length > 0) {
    const avg =
      genuineReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / genuineReviews.length;
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Math.round(avg * 10) / 10,
      reviewCount: genuineReviews.length,
      bestRating: 5,
      worstRating: 1,
    };
    schema.review = genuineReviews.slice(0, 5).map((r) => ({
      '@type': 'Review',
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.rating,
        bestRating: 5,
        worstRating: 1,
      },
      author: {
        '@type': 'Person',
        name: r.user?.name || 'Verified Buyer',
      },
      reviewBody: r.comment,
      datePublished: new Date(r.createdAt).toISOString().split('T')[0],
    }));
  } else if (product.reviewCount && product.reviewCount > 0 && product.rating && product.rating > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.rating,
      reviewCount: product.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return schema;
}
