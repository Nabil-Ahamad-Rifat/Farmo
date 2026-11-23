import { createHash, randomBytes } from 'node:crypto';
import { mailConfigured, sendMail } from '@/lib/mail';

const TOKEN_LIFETIME_MS = 60 * 60 * 1000;

export function createEmailVerificationToken() {
  const token = randomBytes(32).toString('hex');
  return {
    token,
    tokenHash: createHash('sha256').update(token).digest('hex'),
    expiresAt: new Date(Date.now() + TOKEN_LIFETIME_MS),
  };
}

export function getEmailVerificationAppUrl(requestOrigin: string): string | null {
  if (process.env.NODE_ENV === 'development') return requestOrigin;

  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL
    || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
  try {
    const url = new URL(configuredUrl);
    if (url.protocol !== 'https:' || !mailConfigured()) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export async function sendEmailVerification(email: string, verificationUrl: string): Promise<boolean> {
  const expires = new Date(Date.now() + TOKEN_LIFETIME_MS).toUTCString();
  return sendMail({
    to: email,
    subject: 'Verify your Farm Manager email',
    text: `Verify your email address to create your Farm Manager account: ${verificationUrl}\n\nThis link expires in 1 hour (${expires}). If you didn't request this, you can ignore this email.`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 16px">
        <div style="margin-bottom:24px">
          <span style="font-size:18px;font-weight:800;color:#0f172a">Farm Manager</span>
        </div>
        <h1 style="font-size:22px;font-weight:700;color:#0f172a;margin:0 0 8px">Verify your email</h1>
        <p style="color:#64748b;margin:0 0 24px">Confirm this email address to finish creating your account. This link expires in 1 hour.</p>
        <a href="${verificationUrl}" style="display:inline-block;background:#047857;color:white;font-weight:600;padding:12px 28px;border-radius:12px;text-decoration:none;font-size:14px">
          Verify email
        </a>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px">If you didn't request this, you can ignore this email.</p>
        <p style="color:#cbd5e1;font-size:11px;margin-top:4px">Link expires at ${expires}</p>
      </div>
    `,
  });
}
