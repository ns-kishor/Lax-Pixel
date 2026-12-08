import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const SITE_URL = 'https://lax-pixel.live';

function stripFormatting(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[#*_`~>\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateClean(text, maxLen) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim() + '…';
}

async function main() {
  const prods = await prisma.product.findMany({
    include: { category: { select: { name: true, slug: true } } },
  });

  let scanned = 0;
  let alreadyOptimized = 0;
  let updated = 0;
  let missingInfo = 0;

  for (const p of prods) {
    scanned++;
    const name = p.name.replace(/\s+/g, ' ').trim();
    const seoTitle =
      p.seoManualOverride && p.seoTitle
        ? p.seoTitle
        : name.length + 12 <= 65
        ? `${name} | Lax Pixel`
        : `${truncateClean(name, 53)} | Lax Pixel`;

    const rawDesc = stripFormatting(p.description);
    let desc =
      rawDesc.length >= 40
        ? rawDesc
        : `Shop ${name} in ${p.subcategory || p.category?.name || 'curated collection'} at Lax Pixel.`;
    if (p.price > 0 && desc.length < 115) {
      desc = `${desc.replace(/[.!?]+$/, '')}. Price ৳${Number(p.price).toLocaleString('en-US')}.`;
    }
    if (desc.length < 110 && !desc.toLowerCase().includes('lax pixel')) {
      desc = `${desc.replace(/[.!?]+$/, '')}. Fast delivery across Bangladesh at Lax Pixel.`;
    }
    const seoDescription =
      p.seoManualOverride && p.seoDescription ? p.seoDescription : truncateClean(desc, 160);
    const canonicalUrl = `${SITE_URL}/product/${p.slug}`;
    const imageAlt =
      p.seoManualOverride && p.imageAlt
        ? p.imageAlt
        : truncateClean(`${name} — ${p.subcategory || p.category?.name || 'Luxury'} product view`, 125);

    const hasDesc = rawDesc.length >= 20;
    const hasImg = Boolean(p.image && p.image.trim() && p.image !== '/products/hero.png');
    const seoStatus = hasDesc && hasImg ? 'OPTIMIZED' : 'NEEDS_REVIEW';
    if (seoStatus === 'NEEDS_REVIEW') missingInfo++;

    if (
      p.seoTitle === seoTitle &&
      p.seoDescription === seoDescription &&
      p.canonicalUrl === canonicalUrl &&
      p.imageAlt === imageAlt &&
      p.seoStatus === seoStatus
    ) {
      alreadyOptimized++;
    } else {
      await prisma.product.update({
        where: { id: p.id },
        data: {
          seoTitle,
          seoDescription,
          canonicalUrl,
          imageAlt,
          seoStatus,
          seoUpdatedAt: new Date(),
        },
      });
      updated++;
    }
  }

  const cats = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
  });
  let categoriesUpdated = 0;
  for (const c of cats) {
    if (!c.seoTitle || !c.seoDescription || !c.seoIntro) {
      const title = c.seoTitle || `${c.name.trim()} Collection Online | Lax Pixel`;
      const desc =
        c.seoDescription ||
        truncateClean(
          `${c.description ? `${c.description} ` : ''}Explore ${c._count.products} authentic ${c.name} products at Lax Pixel Bangladesh.`,
          160
        );
      const intro =
        c.seoIntro ||
        c.description ||
        `Browse curated ${c.name} items from verified sellers at Lax Pixel.`;
      await prisma.category.update({
        where: { id: c.id },
        data: { seoTitle: title, seoDescription: desc, seoIntro: intro },
      });
      categoriesUpdated++;
    }
  }

  console.log(
    JSON.stringify({
      scanned,
      alreadyOptimized,
      updated,
      missingInfo,
      categoriesTotal: cats.length,
      categoriesUpdated,
    })
  );
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
