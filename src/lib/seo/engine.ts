import { SITE_NAME, SITE_URL, buildCanonicalUrl } from './constants';

export interface ProductSeoInput {
  id: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  price: number;
  comparePrice?: number | null;
  image?: string | null;
  subcategory?: string | null;
  colors?: string | null;
  sizes?: string | null;
  tags?: string | null;
  stock?: number;
  active?: boolean;
  category?: { name?: string | null; slug?: string | null } | null;
  seller?: {
    name?: string | null;
    sellerProfile?: { companyName?: string | null } | null;
  } | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  imageAlt?: string | null;
  seoManualOverride?: boolean;
}

export interface GeneratedProductSeo {
  slug: string;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  imageAlt: string;
  seoStatus: 'OPTIMIZED' | 'NEEDS_REVIEW';
  seoUpdatedAt: Date;
}

/**
 * Convert arbitrary product name into a clean, readable, lowercase hyphenated SEO slug.
 */
export function slugifyText(input: string): string {
  const slug = String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
  return slug || 'product';
}

/**
 * Truncate string cleanly at word boundary within maxLen.
 */
export function truncateClean(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim() + '…';
}

/**
 * Strip HTML/markdown noise for meta descriptions.
 */
export function stripFormatting(text: string): string {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[#*_`~>\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Generate natural, unique Product SEO Title (<= 60–65 chars target).
 */
export function buildProductSeoTitle(name: string, categoryName?: string | null): string {
  const cleanName = name.replace(/\s+/g, ' ').trim();
  const suffix = ` | ${SITE_NAME}`;
  if (cleanName.length + suffix.length <= 65) {
    return `${cleanName}${suffix}`;
  }
  if (categoryName && cleanName.length <= 40) {
    const withCat = `${cleanName} - ${categoryName}${suffix}`;
    if (withCat.length <= 68) return withCat;
  }
  return `${truncateClean(cleanName, 65 - suffix.length)}${suffix}`;
}

/**
 * Generate natural, attribute-rich Meta Description (~140-160 chars) from real product data.
 */
export function buildProductMetaDescription(input: ProductSeoInput): string {
  const cleanName = input.name.replace(/\s+/g, ' ').trim();
  const catName = input.category?.name?.trim();
  const subcat = input.subcategory?.trim();
  const rawDesc = stripFormatting(input.description || '');

  const parts: string[] = [];
  if (rawDesc.length >= 40) {
    parts.push(rawDesc);
  } else {
    const catLabel = subcat ? `${subcat} (${catName || 'Collection'})` : catName || 'curated collection';
    parts.push(`Shop ${cleanName} in ${catLabel} at ${SITE_NAME}.`);
  }

  const attrs: string[] = [];
  if (input.colors && input.colors.trim()) {
    const colorList = input.colors.split(',').map((c) => c.trim()).filter(Boolean).slice(0, 3).join(', ');
    if (colorList) attrs.push(`Colors: ${colorList}`);
  }
  if (input.sizes && input.sizes.trim()) {
    const sizeList = input.sizes.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4).join(', ');
    if (sizeList) attrs.push(`Sizes: ${sizeList}`);
  }
  if (typeof input.price === 'number' && input.price > 0) {
    attrs.push(`Price ৳${input.price.toLocaleString('en-US')}`);
  }

  let combined = parts[0];
  if (attrs.length > 0 && combined.length < 115) {
    combined = `${combined.replace(/[.!?]+$/, '')}. ${attrs.join(' • ')}.`;
  }
  if (combined.length < 110 && !combined.toLowerCase().includes('lax pixel')) {
    combined = `${combined.replace(/[.!?]+$/, '')}. Fast delivery across Bangladesh at ${SITE_NAME}.`;
  }

  return truncateClean(combined, 160);
}

/**
 * Generate descriptive, factual image alt text from real product attributes.
 */
export function buildProductImageAlt(input: ProductSeoInput): string {
  const cleanName = input.name.replace(/\s+/g, ' ').trim();
  const subcat = input.subcategory?.trim();
  const catName = input.category?.name?.trim();
  const firstColor = input.colors?.split(',').map((c) => c.trim()).filter(Boolean)[0];

  const descriptors = [firstColor, subcat || catName].filter(Boolean).join(' ');
  if (descriptors && !cleanName.toLowerCase().includes(descriptors.toLowerCase())) {
    return truncateClean(`${cleanName} — ${descriptors} product view`, 125);
  }
  return truncateClean(`${cleanName} product photo at ${SITE_NAME}`, 125);
}

/**
 * Centralized automated Product SEO Generator.
 * Preserves manual overrides if `seoManualOverride` is true.
 */
export function generateProductSeo(input: ProductSeoInput): GeneratedProductSeo {
  const slug = input.slug?.trim() ? slugifyText(input.slug) : slugifyText(input.name);
  const canonicalUrl = buildCanonicalUrl(`/product/${slug}`);

  const preserveManual = Boolean(input.seoManualOverride);
  const seoTitle =
    preserveManual && input.seoTitle?.trim()
      ? input.seoTitle.trim()
      : buildProductSeoTitle(input.name, input.category?.name);

  const seoDescription =
    preserveManual && input.seoDescription?.trim()
      ? input.seoDescription.trim()
      : buildProductMetaDescription(input);

  const imageAlt =
    preserveManual && input.imageAlt?.trim()
      ? input.imageAlt.trim()
      : buildProductImageAlt(input);

  const hasValidDesc = stripFormatting(input.description || '').length >= 20;
  const hasImage = Boolean(input.image && input.image.trim() && input.image !== '/products/hero.png');
  const seoStatus: 'OPTIMIZED' | 'NEEDS_REVIEW' = hasValidDesc && hasImage ? 'OPTIMIZED' : 'NEEDS_REVIEW';

  return {
    slug,
    seoTitle,
    seoDescription,
    canonicalUrl,
    imageAlt,
    seoStatus,
    seoUpdatedAt: new Date(),
  };
}

/**
 * Generate Category SEO metadata dynamically from real category & product count.
 */
export function generateCategorySeo(category: {
  name: string;
  slug: string;
  description?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoIntro?: string | null;
}, productCount?: number) {
  const cleanName = category.name.trim();
  const title = category.seoTitle?.trim() || `${cleanName} Collection Online | ${SITE_NAME}`;
  const countText = typeof productCount === 'number' && productCount > 0 ? `Explore ${productCount} authentic ${cleanName} products` : `Explore authentic ${cleanName} products`;
  const description =
    category.seoDescription?.trim() ||
    truncateClean(
      category.description?.trim()
        ? `${category.description.trim()} ${countText} online in Bangladesh at ${SITE_NAME}.`
        : `${countText} at ${SITE_NAME}. Verified sellers, transparent pricing in BDT, and fast nationwide delivery.`,
      160
    );
  const canonicalUrl = buildCanonicalUrl(`/category/${category.slug}`);
  const intro =
    category.seoIntro?.trim() ||
    category.description?.trim() ||
    `Browse curated ${cleanName} items from verified sellers at ${SITE_NAME} with fast delivery across Bangladesh.`;

  return { title, description, canonicalUrl, intro, h1: cleanName };
}

/**
 * Compute internal SEO completeness indicator (internal QA metric only, never a Google ranking claim).
 */
export function computeProductSeoCompleteness(p: {
  name?: string | null;
  slug?: string | null;
  description?: string | null;
  image?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  imageAlt?: string | null;
  canonicalUrl?: string | null;
}): { score: number; missing: string[] } {
  const missing: string[] = [];
  let points = 0;

  if (p.seoTitle?.trim()) points += 20;
  else missing.push('SEO Title');

  if (p.seoDescription?.trim() && p.seoDescription.trim().length >= 50) points += 20;
  else missing.push('Meta Description');

  if (p.slug?.trim() && !/^[a-z0-9]{20,}$/.test(p.slug)) points += 15;
  else missing.push('Readable Slug');

  if (p.canonicalUrl?.trim()?.startsWith(SITE_URL)) points += 15;
  else missing.push('Canonical URL');

  if (p.imageAlt?.trim()) points += 15;
  else missing.push('Image Alt Text');

  if (stripFormatting(p.description || '').length >= 20 && p.image?.trim()) points += 15;
  else missing.push('Product Content / Image');

  return { score: points, missing };
}
