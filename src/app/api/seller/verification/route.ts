import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/user-auth';
import { resolveSellerPlans } from '@/lib/seller-plans';

// GET — fetch current seller's verification status, fee amount, and available payment methods
export async function GET(req: NextRequest) {
  try {
    const auth = getAuthenticatedUser(req);
    const userId = auth?.userId;
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const verification = await db.sellerVerification.findUnique({
      where: { userId },
      select: {
        id: true, businessName: true, businessType: true, businessAddress: true,
        businessCity: true, businessCountry: true, nidNumber: true, phone: true,
        whatsapp: true, email: true, website: true, description: true, status: true,
        rejectReason: true, feeAmount: true, paymentMethod: true, transactionId: true,
        senderNumber: true, paymentMethodsData: true, createdAt: true, reviewedAt: true,
      },
    });

    const sellerProfile = await db.sellerProfile.findUnique({
      where: { userId },
    });

    const planSettingsRows = await db.siteSetting.findMany({
      where: {
        key: {
          in: [
            'seller_plan_normal_price',
            'seller_plan_standard_price',
            'seller_plan_business_price',
          ],
        },
      },
    });
    const settingsMap: Record<string, string> = {};
    for (const row of planSettingsRows) settingsMap[row.key] = row.value;
    const plans = resolveSellerPlans(settingsMap);
    const feeAmount = plans[0]?.price ?? 635;

    // All available platform payment methods
    const allPaymentMethods = await db.paymentMethod.findMany({
      where: { active: true },
      orderBy: { sortOrder: 'asc' },
    });

    // Digital methods only (for paying platform verification fee)
    const digitalPaymentMethods = allPaymentMethods.filter(
      m => !['cash_on_delivery', 'Cash on Delivery', 'COD'].includes(m.name)
    );

    return NextResponse.json({
      verification,
      profile: sellerProfile,
      approved: sellerProfile?.approved ?? false,
      feeAmount,
      plans,
      paymentMethods: digitalPaymentMethods,
      allPaymentMethods,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch verification' }, { status: 500 });
  }
}

// POST — submit verification form with profile & fee payment details
export async function POST(req: NextRequest) {
  try {
    const auth = getAuthenticatedUser(req);
    const userId = auth?.userId;
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const body = await req.json();
    const {
      businessName,
      businessType,
      businessAddress,
      businessCity,
      businessCountry,
      nidNumber,
      phone,
      whatsapp,
      email,
      website,
      description,
      paymentMethod,
      transactionId,
      senderNumber,
      paymentMethodsData,
      couponCode: inputCouponCode,
      planType: inputPlanType,
    } = body;

    if (!businessName || !businessType || !businessAddress || !businessCity || !businessCountry || !nidNumber || !phone) {
      return NextResponse.json({ error: 'All required business fields must be filled' }, { status: 400 });
    }

    if (!paymentMethod || !transactionId || !senderNumber) {
      return NextResponse.json({
        error: 'Please select a payment method and provide Transaction ID and Sender Number for verification fee',
      }, { status: 400 });
    }

    const cleanTrx = String(transactionId).trim();
    // SEC-03: Prevent Transaction ID replay & duplication
    const duplicateTrx = await db.sellerVerification.findFirst({
      where: {
        transactionId: { equals: cleanTrx, mode: 'insensitive' },
        status: { in: ['PENDING', 'APPROVED'] },
        userId: { not: userId },
      },
      select: { id: true },
    });
    if (duplicateTrx) {
      return NextResponse.json({
        error: `Transaction ID "${cleanTrx}" has already been used by another seller account. Please use a unique payment transaction.`,
      }, { status: 409 });
    }

    // Check if already submitted and not rejected
    const existing = await db.sellerVerification.findUnique({ where: { userId } });
    if (existing && existing.status === 'APPROVED') {
      return NextResponse.json({ error: 'Your account is already verified' }, { status: 400 });
    }
    if (existing && existing.status === 'PENDING') {
      return NextResponse.json({ error: 'Your verification is already pending review' }, { status: 400 });
    }

    const planSettingsRows = await db.siteSetting.findMany({
      where: {
        key: {
          in: [
            'seller_plan_normal_price',
            'seller_plan_standard_price',
            'seller_plan_business_price',
          ],
        },
      },
    });
    const settingsMap: Record<string, string> = {};
    for (const row of planSettingsRows) settingsMap[row.key] = row.value;
    const plans = resolveSellerPlans(settingsMap);
    const requestedPlanKey = String(inputPlanType || 'NORMAL').toUpperCase();
    const chosenPlan = plans.find((p) => p.key === requestedPlanKey) || plans[0];
    const currentFee = chosenPlan.price;

    // Validate seller verification coupon if provided
    let appliedCouponCode: string | null = null;
    let couponDiscount = 0;
    const cleanCouponCode = typeof inputCouponCode === 'string' ? inputCouponCode.trim().toUpperCase() : '';

    if (cleanCouponCode) {
      const c = await db.coupon.findUnique({ where: { code: cleanCouponCode } });
      if (c && c.active && !c.banned && c.type === 'SELLER_VERIFICATION') {
        const now = new Date();
        const dateOk = (!c.startDate || now >= new Date(c.startDate)) && (!c.endDate || now <= new Date(c.endDate));
        const usesOk = c.maxUses === null || c.usedCount < c.maxUses;
        if (dateOk && usesOk) {
          if (c.discountType === 'PERCENTAGE') {
            couponDiscount = Math.round(((currentFee * c.discountValue) / 100) * 100) / 100;
          } else {
            couponDiscount = Math.min(c.discountValue, currentFee);
          }
          appliedCouponCode = c.code;
          await db.coupon.update({
            where: { id: c.id },
            data: { usedCount: { increment: 1 } },
          });
        }
      }
    }

    const finalFee = Math.max(0, currentFee - couponDiscount);
    const pmDataStr = paymentMethodsData ? (typeof paymentMethodsData === 'string' ? paymentMethodsData : JSON.stringify(paymentMethodsData)) : null;

    const verification = await db.sellerVerification.upsert({
      where: { userId },
      update: {
        businessName,
        businessType,
        businessAddress,
        businessCity,
        businessCountry,
        nidNumber,
        phone,
        whatsapp: whatsapp || null,
        email: email || null,
        website: website || null,
        description: description || null,
        feeAmount: finalFee,
        planType: chosenPlan.key,
        planDurationMonths: chosenPlan.durationMonths,
        couponCode: appliedCouponCode,
        couponDiscount,
        paymentMethod: String(paymentMethod).trim(),
        transactionId: String(transactionId).trim(),
        senderNumber: String(senderNumber).trim(),
        paymentMethodsData: pmDataStr,
        status: 'PENDING',
        reviewedBy: null,
        reviewedAt: null,
        rejectReason: null,
      },
      create: {
        userId,
        businessName,
        businessType,
        businessAddress,
        businessCity,
        businessCountry,
        nidNumber,
        phone,
        whatsapp: whatsapp || null,
        email: email || null,
        website: website || null,
        description: description || null,
        feeAmount: finalFee,
        planType: chosenPlan.key,
        planDurationMonths: chosenPlan.durationMonths,
        couponCode: appliedCouponCode,
        couponDiscount,
        paymentMethod: String(paymentMethod).trim(),
        transactionId: String(transactionId).trim(),
        senderNumber: String(senderNumber).trim(),
        paymentMethodsData: pmDataStr,
      },
    });

    // Ensure sellerProfile exists in pending state & save initial contact & payment method config
    await db.sellerProfile.upsert({
      where: { userId },
      update: {
        companyName: businessName,
        phone: phone || null,
        whatsapp: whatsapp || null,
        email: email || null,
        address: businessAddress || null,
        city: businessCity || null,
        country: businessCountry || 'Bangladesh',
        description: description || '',
        website: website || null,
        paymentMethodsConfig: pmDataStr || undefined,
      },
      create: {
        userId,
        companyName: businessName,
        phone: phone || null,
        whatsapp: whatsapp || null,
        email: email || null,
        address: businessAddress || null,
        city: businessCity || null,
        country: businessCountry || 'Bangladesh',
        description: description || '',
        website: website || null,
        paymentMethodsConfig: pmDataStr || null,
        approved: false,
      },
    });

    await db.user.update({
      where: { id: userId },
      data: {
        role: 'SELLER',
        phone: phone || undefined,
        address: businessAddress || undefined,
        city: businessCity || undefined,
      },
    }).catch(() => {});

    return NextResponse.json({ verification, message: 'Verification submitted successfully' });
  } catch (err) {
    console.error('Submit verification error:', err);
    return NextResponse.json({ error: 'Failed to submit verification' }, { status: 500 });
  }
}
