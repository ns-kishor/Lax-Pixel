import { db } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { verifyAdmin } from '../auth/route';

// GET — list all verification requests
export async function GET(req: NextRequest) {
  try {
    const admin = verifyAdmin(req.headers.get('x-admin-token'));
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }
    const verifications = await db.sellerVerification.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, createdAt: true } },
      },
    });
    return NextResponse.json({ verifications });
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

// PUT — approve or reject a verification
export async function PUT(req: NextRequest) {
  try {
    const admin = verifyAdmin(req.headers.get('x-admin-token'));
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }
    const { id, action, rejectReason } = await req.json();

    if (!id || !action || !['APPROVE', 'REJECT'].includes(action)) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const verification = await db.sellerVerification.findUnique({ where: { id } });
    if (!verification) return NextResponse.json({ error: 'Verification not found' }, { status: 404 });

    const status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';

    await db.sellerVerification.update({
      where: { id },
      data: {
        status,
        reviewedBy: admin.adminId,
        reviewedAt: new Date(),
        rejectReason: action === 'REJECT' ? (rejectReason || 'Verification rejected') : null,
      },
    });

    // If approved, also update sellerProfile.approved with all details and plan validity
    if (action === 'APPROVE') {
      const durationMonths = verification.planDurationMonths || 6;
      const planExpiresAt = new Date();
      planExpiresAt.setMonth(planExpiresAt.getMonth() + durationMonths);

      await db.sellerProfile.upsert({
        where: { userId: verification.userId },
        update: {
          approved: true,
          planType: verification.planType || 'NORMAL',
          planExpiresAt,
          companyName: verification.businessName,
          phone: verification.phone || undefined,
          whatsapp: verification.whatsapp || undefined,
          email: verification.email || undefined,
          address: verification.businessAddress || undefined,
          city: verification.businessCity || undefined,
          country: verification.businessCountry || undefined,
          website: verification.website || undefined,
          description: verification.description || undefined,
          ...(verification.paymentMethodsData ? { paymentMethodsConfig: verification.paymentMethodsData } : {}),
        },
        create: {
          userId: verification.userId,
          companyName: verification.businessName,
          phone: verification.phone || null,
          whatsapp: verification.whatsapp || null,
          email: verification.email || null,
          address: verification.businessAddress || null,
          city: verification.businessCity || null,
          country: verification.businessCountry || 'Bangladesh',
          website: verification.website || null,
          description: verification.description || '',
          paymentMethodsConfig: verification.paymentMethodsData || null,
          approved: true,
          planType: verification.planType || 'NORMAL',
          planExpiresAt,
        },
      });
      await db.user.update({
        where: { id: verification.userId },
        data: { role: 'SELLER' },
      }).catch(() => {});
    } else {
      // If rejected, ensure approved is false
      await db.sellerProfile.updateMany({
        where: { userId: verification.userId },
        data: { approved: false },
      });
    }

    return NextResponse.json({ success: true, status });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
