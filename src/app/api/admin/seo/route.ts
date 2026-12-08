import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyAdmin } from '../auth/route';
import {
  computeProductSeoCompleteness,
  generateCategorySeo,
  generateProductSeo,
  slugifyText,
} from '@/lib/seo/engine';
import { SITE_URL, STATIC_PAGES_SEO } from '@/lib/seo/constants';

// GET: Admin SEO Overview, Diagnostics & Product SEO List
export async function GET(req: NextRequest) {
  try {
    const admin = verifyAdmin(req.headers.get('x-admin-token'));
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const [products, categories, redirectsCount] = await Promise.all([
      db.product.findMany({
        where: { active: { not: false } },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          price: true,
          comparePrice: true,
          image: true,
          subcategory: true,
          colors: true,
          sizes: true,
          stock: true,
          seoTitle: true,
          seoDescription: true,
          canonicalUrl: true,
          imageAlt: true,
          seoManualOverride: true,
          seoStatus: true,
          seoUpdatedAt: true,
          category: { select: { id: true, name: true, slug: true } },
        },
      }),
      db.category.findMany({
        include: { _count: { select: { products: true } } },
      }),
      db.seoRedirect.count(),
    ]);

    const titleMap = new Map<string, string[]>();
    const descMap = new Map<string, string[]>();

    let optimizedCount = 0;
    let needsReviewCount = 0;
    let pendingCount = 0;
    let missingAltCount = 0;

    const enrichedProducts = products.map((p) => {
      if (p.seoStatus === 'OPTIMIZED') optimizedCount++;
      else if (p.seoStatus === 'NEEDS_REVIEW') needsReviewCount++;
      else pendingCount++;

      if (!p.imageAlt?.trim()) missingAltCount++;

      if (p.seoTitle?.trim()) {
        const key = p.seoTitle.trim().toLowerCase();
        titleMap.set(key, [...(titleMap.get(key) || []), p.id]);
      }
      if (p.seoDescription?.trim()) {
        const key = p.seoDescription.trim().toLowerCase();
        descMap.set(key, [...(descMap.get(key) || []), p.id]);
      }

      const completeness = computeProductSeoCompleteness(p);
      return {
        ...p,
        completeness,
      };
    });

    const duplicateTitles = Array.from(titleMap.entries())
      .filter(([, ids]) => ids.length > 1)
      .map(([title, productIds]) => ({ title, count: productIds.length, productIds }));

    const duplicateDescriptions = Array.from(descMap.entries())
      .filter(([, ids]) => ids.length > 1)
      .map(([description, productIds]) => ({ description, count: productIds.length, productIds }));

    const indexableCount =
      products.length + categories.length + 2 + Object.keys(STATIC_PAGES_SEO).length;

    return NextResponse.json({
      overview: {
        totalPublishedProducts: products.length,
        optimizedCount,
        needsReviewCount,
        pendingCount,
        missingAltCount,
        categoriesCount: categories.length,
        redirectsCount,
        indexablePagesCount: indexableCount,
        noindexRoutesCount: 11,
        duplicateTitlesCount: duplicateTitles.length,
        duplicateDescriptionsCount: duplicateDescriptions.length,
        sitemaps: [
          `${SITE_URL}/sitemap.xml`,
          `${SITE_URL}/sitemap-products.xml`,
          `${SITE_URL}/sitemap-categories.xml`,
          `${SITE_URL}/sitemap-pages.xml`,
          `${SITE_URL}/sitemap-images.xml`,
        ],
        merchantFeedUrl: `${SITE_URL}/api/feeds/google-merchant.xml`,
        robotsUrl: `${SITE_URL}/robots.txt`,
      },
      duplicateTitles,
      duplicateDescriptions,
      products: enrichedProducts,
    });
  } catch (error) {
    console.error('Admin SEO GET error:', error);
    return NextResponse.json({ error: 'Failed to load SEO overview.' }, { status: 500 });
  }
}

// POST: Bulk SEO Migration & Optimization for all existing products and categories
export async function POST(req: NextRequest) {
  try {
    const admin = verifyAdmin(req.headers.get('x-admin-token'));
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    if (body.action !== 'MIGRATE_ALL') {
      return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
    }

    const [products, categories] = await Promise.all([
      db.product.findMany({
        include: { category: { select: { name: true, slug: true } } },
      }),
      db.category.findMany({
        include: { _count: { select: { products: true } } },
      }),
    ]);

    let scanned = 0;
    let alreadyOptimized = 0;
    let updated = 0;
    let missingInfo = 0;
    let manualReviewRequired = 0;
    let failed = 0;

    for (const p of products) {
      scanned++;
      try {
        const hadAllSeo = Boolean(
          p.seoTitle?.trim() &&
            p.seoDescription?.trim() &&
            p.canonicalUrl?.trim() &&
            p.imageAlt?.trim() &&
            p.seoStatus === 'OPTIMIZED'
        );

        const seo = generateProductSeo(p);
        if (seo.seoStatus === 'NEEDS_REVIEW') {
          missingInfo++;
          manualReviewRequired++;
        }

        if (hadAllSeo && p.seoTitle === seo.seoTitle && p.seoDescription === seo.seoDescription) {
          alreadyOptimized++;
          continue;
        }

        await db.product.update({
          where: { id: p.id },
          data: {
            seoTitle: seo.seoTitle,
            seoDescription: seo.seoDescription,
            canonicalUrl: seo.canonicalUrl,
            imageAlt: seo.imageAlt,
            seoStatus: seo.seoStatus,
            seoUpdatedAt: seo.seoUpdatedAt,
          },
        });
        updated++;
      } catch (err) {
        console.error(`SEO migration failed for product ${p.id}:`, err);
        failed++;
      }
    }

    let categoriesUpdated = 0;
    for (const c of categories) {
      const catSeo = generateCategorySeo(c, c._count.products);
      if (!c.seoTitle || !c.seoDescription || !c.seoIntro) {
        await db.category.update({
          where: { id: c.id },
          data: {
            seoTitle: c.seoTitle || catSeo.title,
            seoDescription: c.seoDescription || catSeo.description,
            seoIntro: c.seoIntro || catSeo.intro,
          },
        });
        categoriesUpdated++;
      }
    }

    return NextResponse.json({
      success: true,
      report: {
        scanned,
        alreadyOptimized,
        updated,
        missingInfo,
        manualReviewRequired,
        failed,
        categoriesUpdated,
      },
    });
  } catch (error) {
    console.error('Admin SEO migration error:', error);
    return NextResponse.json({ error: 'Failed to run SEO migration.' }, { status: 500 });
  }
}

// PUT: Update individual Product SEO metadata (preserves manual override & creates 301 redirect if slug changes)
export async function PUT(req: NextRequest) {
  try {
    const admin = verifyAdmin(req.headers.get('x-admin-token'));
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Product ID is required.' }, { status: 400 });
    }

    const existing = await db.product.findUnique({
      where: { id },
      include: { category: { select: { name: true, slug: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    let nextSlug = existing.slug;
    let slugChanged = false;
    if (body.slug !== undefined && String(body.slug).trim()) {
      const requestedSlug = slugifyText(String(body.slug));
      if (requestedSlug && requestedSlug !== existing.slug) {
        const collision = await db.product.findFirst({
          where: { slug: requestedSlug, NOT: { id } },
        });
        if (collision) {
          return NextResponse.json({ error: 'Another product already uses this slug.' }, { status: 409 });
        }
        nextSlug = requestedSlug;
        slugChanged = true;
      }
    }

    const manualOverride =
      body.seoManualOverride !== undefined ? Boolean(body.seoManualOverride) : true;

    const seo = generateProductSeo({
      ...existing,
      slug: nextSlug,
      seoTitle: body.seoTitle !== undefined ? String(body.seoTitle) : existing.seoTitle,
      seoDescription:
        body.seoDescription !== undefined ? String(body.seoDescription) : existing.seoDescription,
      imageAlt: body.imageAlt !== undefined ? String(body.imageAlt) : existing.imageAlt,
      seoManualOverride: manualOverride,
    });

    const updated = await db.$transaction(async (tx) => {
      if (slugChanged) {
        await tx.seoRedirect.upsert({
          where: { sourcePath: `/product/${existing.slug}` },
          update: { destinationPath: `/product/${nextSlug}`, statusCode: 301 },
          create: {
            sourcePath: `/product/${existing.slug}`,
            destinationPath: `/product/${nextSlug}`,
            statusCode: 301,
          },
        });
      }

      return tx.product.update({
        where: { id },
        data: {
          slug: nextSlug,
          seoTitle: seo.seoTitle,
          seoDescription: seo.seoDescription,
          canonicalUrl: seo.canonicalUrl,
          imageAlt: seo.imageAlt,
          seoManualOverride: manualOverride,
          seoStatus: seo.seoStatus,
          seoUpdatedAt: seo.seoUpdatedAt,
        },
      });
    });

    return NextResponse.json({ success: true, product: updated, slugChanged });
  } catch (error) {
    console.error('Admin SEO PUT error:', error);
    return NextResponse.json({ error: 'Failed to update product SEO.' }, { status: 500 });
  }
}
