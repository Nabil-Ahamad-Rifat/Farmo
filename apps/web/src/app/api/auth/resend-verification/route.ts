import { NextRequest, NextResponse } from 'next/server';
import { forgotPasswordSchema } from '@farm/shared-validation';
import { db } from '@/lib/db';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';
import {
  createEmailVerificationToken,
  getEmailVerificationAppUrl,
  sendEmailVerification,
} from '@/lib/auth/email-verification';

const GENERIC_RESPONSE = { message: 'If an account is awaiting verification, a new link will be sent.' };
const RATE_LIMIT_WINDOW = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimit(`resend-verification:${ip}`, 5, RATE_LIMIT_WINDOW))) {
      return tooManyRequests('Too many requests. Please try again later.');
    }

    const parsed = forgotPasswordSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: 'A valid email is required' }, { status: 400 });
    }

    const { email } = parsed.data;
    if (!(await checkRateLimit(`resend-verification-email:${email}`, 3, RATE_LIMIT_WINDOW))) {
      return NextResponse.json(GENERIC_RESPONSE);
    }

    const pending = await db.pendingRegistration.findUnique({
      where: { email },
      select: { id: true, expiresAt: true, used: true },
    });
    if (!pending || pending.used || pending.expiresAt <= new Date()) {
      return NextResponse.json(GENERIC_RESPONSE);
    }

    const appUrl = getEmailVerificationAppUrl(req.nextUrl.origin);
    if (!appUrl) {
      console.error('Email verification is unavailable: configure NEXT_PUBLIC_APP_URL and an email service.');
      return NextResponse.json({ error: 'Email verification is temporarily unavailable. Please try again later.' }, { status: 503 });
    }

    const { token, tokenHash, expiresAt } = createEmailVerificationToken();
    const updated = await db.pendingRegistration.updateMany({
      where: { id: pending.id, used: false, expiresAt: { gt: new Date() } },
      data: { tokenHash, expiresAt },
    });
    if (updated.count !== 1) return NextResponse.json(GENERIC_RESPONSE);

    const verificationUrl = `${appUrl}/verify-email?token=${token}`;
    let sent: boolean;
    try {
      sent = await sendEmailVerification(email, verificationUrl);
    } catch (err) {
      console.error('Verification email delivery failed:', err);
      return NextResponse.json({ error: 'Verification email could not be sent. Please try again later.' }, { status: 503 });
    }
    if (sent) return NextResponse.json(GENERIC_RESPONSE);

    if (process.env.NODE_ENV === 'development') {
      console.log(`\n=== EMAIL VERIFICATION LINK (dev mode) ===\n${verificationUrl}\n===========================================\n`);
      return NextResponse.json({
        ...GENERIC_RESPONSE,
        devVerificationUrl: `/verify-email?token=${token}`,
      });
    }

    console.error('Verification email was not accepted by the configured email service.');
    return NextResponse.json({ error: 'Verification email could not be sent. Please try again later.' }, { status: 503 });
  } catch (err) {
    console.error('Resend verification error:', err);
    return NextResponse.json({ error: 'Could not process the request. Please try again later.' }, { status: 500 });
  }
}
