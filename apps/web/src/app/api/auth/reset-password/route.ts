import { NextRequest, NextResponse } from 'next/server';
import { notRevoked } from '@/lib/auth/refreshToken';
import { resetPasswordCodeSchema, resetPasswordSchema } from '@farm/shared-validation';
import { consumeResetCode, consumeResetToken } from '@/lib/auth/reset-token';
import { hashPassword } from '@/lib/auth/password';
import { db } from '@/lib/db';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimit(`reset-password:${ip}`, 10, 15 * 60 * 1000))) {
      return tooManyRequests();
    }

    const body = await req.json().catch(() => null);
    const codeParsed = resetPasswordCodeSchema.safeParse(body);
    const tokenParsed = resetPasswordSchema.safeParse(body);
    if (!codeParsed.success && !tokenParsed.success) {
      const issues = [codeParsed, tokenParsed].flatMap((parsed) => parsed.success ? [] : parsed.error.issues);
      const short = issues.some((issue) => issue.path[0] === 'newPassword' && issue.code === 'too_small');
      return NextResponse.json({
        error: short ? 'Password must be at least 8 characters' : 'Email, code, and new password are required',
      }, { status: 400 });
    }

    let email: string | null;
    let newPassword: string;
    if (codeParsed.success) {
      const reset = codeParsed.data;
      if (!(await checkRateLimit(`reset-password-code:${reset.email}`, 5, 15 * 60 * 1000))) {
        return tooManyRequests('Too many code attempts. Please try again later.');
      }
      email = await consumeResetCode(reset.email, reset.code) ? reset.email : null;
      newPassword = reset.newPassword;
    } else if (tokenParsed.success) {
      email = await consumeResetToken(tokenParsed.data.token);
      newPassword = tokenParsed.data.newPassword;
    } else {
      return NextResponse.json({ error: 'Email, code, and new password are required' }, { status: 400 });
    }

    if (!email) {
      return NextResponse.json({ error: 'Invalid or expired reset code or link. Please request a new one.' }, { status: 400 });
    }

    const hashed = await hashPassword(newPassword);

    // A new password logs out every old session (web and phone).
    const user = await db.user.findUnique({ where: { email }, select: { id: true, tokenVersion: true } });
    if (user) {
      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { password: hashed, tokenVersion: (user.tokenVersion ?? 0) + 1 },
        });
        await tx.refreshToken.updateMany({
          where: { userId: user.id, ...notRevoked },
          data: { revokedAt: new Date() },
        });
        await tx.passwordResetToken.updateMany({ where: { email, used: false }, data: { used: true } });
      });
    }

    const response = NextResponse.json({ message: 'Password reset successfully. You can now sign in.' });
    response.cookies.set('token', '', {
      httpOnly: true,
      expires: new Date(0),
      path: '/',
    });
    return response;
  } catch (err: unknown) {
    console.error('Reset password error:', err);
    return NextResponse.json({ error: 'Failed to reset password' }, { status: 500 });
  }
}
