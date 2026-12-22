import { NextRequest, NextResponse } from 'next/server';
import { forgotPasswordSchema } from '@farm/shared-validation';
import { db } from '@/lib/db';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';
import {
  createEmailVerificationCode,
  getEmailVerificationAppUrl,
  sendEmailVerification,
} from '@/lib/auth/email-verification';

const GENERIC_RESPONSE = { message: 'If an account is awaiting verification, a new code will be sent.' };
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
      select: { id: true, tokenHash: true, used: true },
    });
    if (!pending || pending.used) {
      return NextResponse.json(GENERIC_RESPONSE);
    }

    const appUrl = getEmailVerificationAppUrl(req.nextUrl.origin);
    if (!appUrl) {
      console.error('Email verification is unavailable: configure NEXT_PUBLIC_APP_URL and an email service.');
      return NextResponse.json({ error: 'Email verification is temporarily unavailable. Please try again later.' }, { status: 503 });
    }

    const { code, tokenHash, expiresAt } = await createEmailVerificationCode();
    const updated = await db.pendingRegistration.updateMany({
      where: { id: pending.id, tokenHash: pending.tokenHash, used: false },
      data: { tokenHash, expiresAt },
    });
    if (updated.count !== 1) return NextResponse.json(GENERIC_RESPONSE);

    const verificationUrl = `${appUrl}/verify-email`;
    let sent: boolean;
    try {
      sent = await sendEmailVerification(email, code, verificationUrl);
    } catch (err) {
      console.error('Verification email delivery failed:', err);
      return NextResponse.json({ error: 'Verification email could not be sent. Please try again later.' }, { status: 503 });
    }
    if (sent) return NextResponse.json(GENERIC_RESPONSE);

    if (process.env.NODE_ENV === 'development') {
      console.log(`\n=== EMAIL VERIFICATION CODE (dev mode) ===\n${code}\n===========================================\n`);
      return NextResponse.json({
        ...GENERIC_RESPONSE,
        devVerificationCode: code,
      });
    }

    console.error('Verification email was not accepted by the configured email service.');
    return NextResponse.json({ error: 'Verification email could not be sent. Please try again later.' }, { status: 503 });
  } catch (err) {
    console.error('Resend verification error:', err);
    return NextResponse.json({ error: 'Could not process the request. Please try again later.' }, { status: 500 });
  }
}
