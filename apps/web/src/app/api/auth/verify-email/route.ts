import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';

const verificationSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
});

export async function POST(req: NextRequest) {
  if (!(await checkRateLimit(`verify-email:${getClientIp(req)}`, 10, 15 * 60 * 1000))) {
    return tooManyRequests('Too many verification attempts. Please try again later.');
  }

  const parsed = verificationSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'This verification link is invalid or has expired.' }, { status: 400 });
  }

  const tokenHash = createHash('sha256').update(parsed.data.token).digest('hex');
  try {
    const result = await db.$transaction(async (tx) => {
      const pending = await tx.pendingRegistration.findUnique({ where: { tokenHash } });
      if (!pending || pending.used || pending.expiresAt <= new Date()) return 'invalid';

      const claimed = await tx.pendingRegistration.updateMany({
        where: { id: pending.id, tokenHash, used: false, expiresAt: { gt: new Date() } },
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
      return NextResponse.json({ error: 'This verification link is invalid or has expired. Request a new link to continue.' }, { status: 400 });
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
