import { NextRequest, NextResponse } from 'next/server';
import { changePasswordSchema } from '@farm/shared-validation';
import { db } from '@/lib/db';
import { withAuth } from '@/lib/middleware/withAuth';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { notRevoked } from '@/lib/auth/refreshToken';
import { rateLimitUser, tooManyRequests } from '@/lib/rate-limit';

export const POST = withAuth(async (req: NextRequest, { userId }) => {
  if (!(await rateLimitUser(userId, 'password-change', 5, 60 * 60 * 1000))) {
    return tooManyRequests('Too many password change attempts. Please try again later.');
  }

  const parsed = changePasswordSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid password change request' }, { status: 400 });
  }

  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, password: true, tokenVersion: true },
    });
    if (!user) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    if (!user.password) {
      return NextResponse.json({
        error: 'This account does not have a password. Use Forgot password on the sign-in screen to set one.',
      }, { status: 409 });
    }

    const { currentPassword, newPassword } = parsed.data;
    if (!(await verifyPassword(currentPassword, user.password))) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
    }
    if (await verifyPassword(newPassword, user.password)) {
      return NextResponse.json({ error: 'New password must be different from your current password.' }, { status: 400 });
    }

    const hashedPassword = await hashPassword(newPassword);
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { password: hashedPassword, tokenVersion: (user.tokenVersion ?? 0) + 1 },
      });
      await tx.refreshToken.updateMany({
        where: { userId: user.id, ...notRevoked },
        data: { revokedAt: new Date() },
      });
      await tx.passwordResetToken.deleteMany({ where: { email: user.email } });
    });

    const response = NextResponse.json({ message: 'Password changed. Please sign in again.' });
    response.cookies.set('token', '', {
      httpOnly: true,
      expires: new Date(0),
      path: '/',
    });
    return response;
  } catch (err) {
    console.error('Change password error:', err);
    return NextResponse.json({ error: 'Could not change your password right now. Please try again later.' }, { status: 500 });
  }
});
