import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { tryAdminLogin, verifyAdminToken, verifyAdminPassword, hashPassword, generateAdminToken, sessions } from '@/lib/admin-auth';
import { adminAuthLimiter, getClientIp } from '@/lib/rate-limit';

export { sessions };

const DEFAULT_RESET_PASSWORD = process.env.ADMIN_INITIAL_PASSWORD || 'ChangeMeNow!2026';

/** Verify admin token — re-exported for other routes */
export const verifyAdmin = verifyAdminToken;

// GET: Check admin account status (protected)
export async function GET(req: NextRequest) {
  try {
    const admin = verifyAdminToken(req.headers.get('x-admin-token'));
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const admins = await db.admin.findMany({
      select: { id: true, email: true, name: true, role: true, lastLogin: true },
    });
    return NextResponse.json({ adminCount: admins.length, admins, activeSessions: sessions.size });
  } catch (error) {
    console.error('Admin status error:', error);
    return NextResponse.json({ error: 'Failed to retrieve admin status.' }, { status: 500 });
  }
}

// POST: Login
export async function POST(req: NextRequest) {
  try {
    // SEC-FIND-07: Rate limiting on admin logins (5 per 15 min per IP)
    const ip = getClientIp(req);
    const limit = adminAuthLimiter.check(ip);
    if (!limit.success) {
      return NextResponse.json({ error: limit.message }, { status: 429 });
    }

    let body: Record<string, unknown>;
    try { body = await req.json(); } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const email = String(body.email || '').trim();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const result = await tryAdminLogin(email, password);
    if (!result) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Admin login error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

// PUT: Change password with body params or initial setup
export async function PUT(req: NextRequest) {
  try {
    let body: Record<string, unknown> = {};
    try { body = await req.json(); } catch { /* no body */ }

    // Change password with current/new password
    if (body.action === 'change-password') {
      const admin = verifyAdminToken(req.headers.get('x-admin-token'));
      if (!admin) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
      }

      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');

      if (!currentPassword || !newPassword) {
        return NextResponse.json({ error: 'Current password and new password are required.' }, { status: 400 });
      }

      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'New password must be at least 6 characters.' }, { status: 400 });
      }

      const adminRecord = await db.admin.findUnique({ where: { id: admin.adminId } });
      if (!adminRecord) {
        return NextResponse.json({ error: 'Admin not found.' }, { status: 404 });
      }

      if (!verifyAdminPassword(currentPassword, adminRecord.password)) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
      }

      const newHash = hashPassword(newPassword);
      await db.admin.update({ where: { id: adminRecord.id }, data: { password: newHash } });
      return NextResponse.json({ success: true, message: 'Password changed successfully.' });
    }

    // Change login email / ID (with current password verification)
    if (body.action === 'change-email') {
      const callerAdmin = verifyAdminToken(req.headers.get('x-admin-token'));
      if (!callerAdmin) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
      }

      const newEmail = String(body.newEmail || '').trim().toLowerCase();
      const currentPassword = String(body.currentPassword || '');

      if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
        return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
      }
      if (!currentPassword) {
        return NextResponse.json({ error: 'Current password is required to change login email.' }, { status: 400 });
      }

      const adminRecord = await db.admin.findUnique({ where: { id: callerAdmin.adminId } });
      if (!adminRecord) {
        return NextResponse.json({ error: 'Admin account not found.' }, { status: 404 });
      }

      if (!verifyAdminPassword(currentPassword, adminRecord.password)) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
      }

      const existing = await db.admin.findFirst({
        where: { email: newEmail, NOT: { id: adminRecord.id } },
      });
      if (existing) {
        return NextResponse.json({ error: 'This email is already used by another admin.' }, { status: 409 });
      }

      const updatedAdmin = await db.admin.update({
        where: { id: adminRecord.id },
        data: { email: newEmail },
      });

      const oldToken = req.headers.get('x-admin-token');
      if (oldToken) sessions.delete(oldToken);

      const newToken = generateAdminToken({ id: updatedAdmin.id, email: updatedAdmin.email });
      sessions.set(newToken, { adminId: updatedAdmin.id, email: updatedAdmin.email, createdAt: Date.now() });

      return NextResponse.json({
        success: true,
        message: 'Login email updated successfully.',
        token: newToken,
        admin: {
          id: updatedAdmin.id,
          email: updatedAdmin.email,
          name: updatedAdmin.name,
          role: updatedAdmin.role,
        },
      });
    }

    // Default / reset: only allowed during initial bootstrap if no admin exists, or by authenticated super admin
    const admin = await db.admin.findFirst();
    if (!admin) {
      const newHash = hashPassword(DEFAULT_RESET_PASSWORD);
      const created = await db.admin.create({
        data: { email: 'admin@laxpixel.com', password: newHash, name: 'Admin', role: 'SUPER_ADMIN' },
      });
      return NextResponse.json({ success: true, message: 'Admin account initialized.', email: created.email });
    }

    // If admin already exists, reset requires valid admin auth
    const callerAdmin = verifyAdminToken(req.headers.get('x-admin-token'));
    if (!callerAdmin) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const newHash = hashPassword(DEFAULT_RESET_PASSWORD);
    await db.admin.update({ where: { id: admin.id }, data: { password: newHash } });
    return NextResponse.json({ success: true, message: 'Password reset successfully.', email: admin.email });
  } catch (error) {
    console.error('Admin password reset error:', error);
    return NextResponse.json({ error: 'Reset failed. Please verify credentials and try again.' }, { status: 500 });
  }
}

// DELETE: Logout
export async function DELETE(req: NextRequest) {
  const authHeader = req.headers.get('x-admin-token');
  if (authHeader) sessions.delete(authHeader);
  return NextResponse.json({ success: true });
}
