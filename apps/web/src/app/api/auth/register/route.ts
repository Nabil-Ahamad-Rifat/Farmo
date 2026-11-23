import { NextRequest, NextResponse } from 'next/server';
import { registerSchema } from '@farm/shared-validation';
import { db } from '@/lib/db';
import { hashPassword } from '@/lib/auth/password';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';
import {
  createEmailVerificationToken,
  getEmailVerificationAppUrl,
  sendEmailVerification,
} from '@/lib/auth/email-verification';

const EMAIL_LIMIT_WINDOW = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimit(`register:${ip}`, 10, 60 * 60 * 1000))) {
      return tooManyRequests('Too many registration attempts from this network. Please try again later.');
    }

    const parsed = registerSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const message = issue?.path[0] === 'password'
        ? 'Password must be at least 8 characters'
        : 'Name, a valid email, and password are required';
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const { name, email, password, tenantName } = parsed.data;
    if (!(await checkRateLimit(`register-email:${email}`, 3, EMAIL_LIMIT_WINDOW))) {
      return tooManyRequests('Too many verification requests for this email. Please try again later.');
    }

    const appUrl = getEmailVerificationAppUrl(req.nextUrl.origin);
    if (!appUrl) {
      console.error('Email verification is unavailable: configure NEXT_PUBLIC_APP_URL and an email service.');
      return NextResponse.json({ error: 'Email verification is temporarily unavailable. Please try again later.' }, { status: 503 });
    }

    if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
      return NextResponse.json({ error: 'Could not create an account with these details' }, { status: 409 });
    }

    const hashedPassword = await hashPassword(password);
    const { token, tokenHash, expiresAt } = createEmailVerificationToken();
    await db.pendingRegistration.upsert({
      where: { email },
      create: {
        name,
        email,
        password: hashedPassword,
        tenantName,
        tokenHash,
        expiresAt,
      },
      update: {
        name,
        password: hashedPassword,
        tenantName,
        tokenHash,
        expiresAt,
        used: false,
      },
    });

    const verificationUrl = `${appUrl}/verify-email?token=${token}`;
    let sent: boolean;
    try {
      sent = await sendEmailVerification(email, verificationUrl);
    } catch (err) {
      console.error('Verification email delivery failed:', err);
      return NextResponse.json({ error: 'Verification email could not be sent. Please try again later.' }, { status: 503 });
    }
    if (sent) {
      return NextResponse.json(
        { message: 'Check your email for a verification link. It expires in 1 hour.' },
        { status: 202 }
      );
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`\n=== EMAIL VERIFICATION LINK (dev mode) ===\n${verificationUrl}\n===========================================\n`);
      return NextResponse.json({
        message: 'Email is not configured on this development server.',
        devVerificationUrl: `/verify-email?token=${token}`,
      }, { status: 202 });
    }

    console.error('Verification email was not accepted by the configured email service.');
    return NextResponse.json({ error: 'Verification email could not be sent. Please try again later.' }, { status: 503 });
  } catch (err) {
    console.error('Registration error:', err);
    return NextResponse.json({ error: 'Could not start account registration. Please try again later.' }, { status: 500 });
  }
}
