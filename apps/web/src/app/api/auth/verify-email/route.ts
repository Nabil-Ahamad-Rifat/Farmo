import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';
import { verifyEmailVerificationCode } from '@/lib/auth/email-verification';

const verificationSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().regex(/^\d{6}$/),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!(await checkRateLimit(`verify-email:${ip}`, 10, 15 * 60 * 1000))) {
    return tooManyRequests('Too many verification attempts. Please try again later.');
  }

  const parsed = verificationSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'This verification code is invalid or has expired.' }, { status: 400 });
  }

  const { email, code } = parsed.data;
  if (!(await checkRateLimit(`verify-email-code:${email}`, 5, 15 * 60 * 1000))) {
    return tooManyRequests('Too many verification attempts for this email. Please try again later.');
  }

  try {
    const result = await db.$transaction(async (tx) => {
      const pending = await tx.pendingRegistration.findUnique({ where: { email } });
      const validCode = await verifyEmailVerificationCode(code, pending?.tokenHash);
      if (!pending || pending.used || pending.expiresAt <= new Date() || !validCode) return 'invalid';

      const claimed = await tx.pendingRegistration.updateMany({
        where: { id: pending.id, tokenHash: pending.tokenHash, used: false, expiresAt: { gt: new Date() } },
        data: { used: true, expiresAt: new Date() },
      });
      if (claimed.count !== 1) return 'invalid';

      if (await tx.user.findUnique({ where: { email: pending.email }, select: { id: true } })) {
        return 'existing';
      }

      const tenant = await tx.tenant.create({
        data: { name: pending.tenantName || `${pending.name.split(' ')[0]}'s Farm` },
      });
      await tx.user.create({
        data: {
          name: pending.name,
          email: pending.email,
          password: pending.password,
          role: 'owner',
          tenantId: tenant.id,
        },
      });
      return 'verified';
    });

    if (result === 'invalid') {
      return NextResponse.json({ error: 'This verification code is invalid or has expired. Request a new code to continue.' }, { status: 400 });
    }
    if (result === 'existing') {
      return NextResponse.json({ error: 'An account already exists for this email. Please sign in instead.' }, { status: 409 });
    }
    return NextResponse.json({ message: 'Email verified. You can now sign in.' });
  } catch (err) {
    console.error('Email verification error:', err);
    return NextResponse.json({ error: 'Could not verify this email right now. Please try again later.' }, { status: 500 });
  }
}
