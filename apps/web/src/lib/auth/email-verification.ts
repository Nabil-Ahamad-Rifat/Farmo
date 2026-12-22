import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { mailConfigured, sendMail } from '@/lib/mail';

const CODE_LIFETIME_MS = 60 * 60 * 1000;

export async function createEmailVerificationCode() {
  const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
  return {
    code,
    tokenHash: await bcrypt.hash(code, 12),
    expiresAt: new Date(Date.now() + CODE_LIFETIME_MS),
  };
}

let dummyCodeHash: Promise<string> | undefined;

export async function verifyEmailVerificationCode(code: string, codeHash?: string): Promise<boolean> {
  if (codeHash && /^\$2[aby]\$\d{2}\$/.test(codeHash)) return bcrypt.compare(code, codeHash);
  dummyCodeHash ??= bcrypt.hash('farmo-invalid-verification-code', 12);
  await bcrypt.compare(code, await dummyCodeHash);
  return false;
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

export async function sendEmailVerification(email: string, code: string, verificationUrl: string): Promise<boolean> {
  const expires = new Date(Date.now() + CODE_LIFETIME_MS).toUTCString();
  return sendMail({
    to: email,
    subject: 'Verify your Farm Manager email',
    text: `Your Farm Manager verification code is ${code}. Enter it at ${verificationUrl} to finish creating your account.\n\nThis code expires in 1 hour (${expires}). If you didn't request this, you can ignore this email.`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 16px">
        <div style="margin-bottom:24px">
          <span style="font-size:18px;font-weight:800;color:#0f172a">Farm Manager</span>
        </div>
        <h1 style="font-size:22px;font-weight:700;color:#0f172a;margin:0 0 8px">Verify your email</h1>
        <p style="color:#64748b;margin:0 0 16px">Enter this code in Farm Manager to finish creating your account.</p>
        <p style="display:inline-block;background:#f1f5f9;color:#0f172a;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:8px;padding:12px 20px;border-radius:12px">${code}</p>
        <p style="color:#64748b;margin:16px 0 24px">Open <a href="${verificationUrl}" style="color:#047857">Farm Manager</a> and enter the code above.</p>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px">If you didn't request this, you can ignore this email.</p>
        <p style="color:#cbd5e1;font-size:11px;margin-top:4px">Code expires at ${expires}</p>
      </div>
    `,
  });
}
