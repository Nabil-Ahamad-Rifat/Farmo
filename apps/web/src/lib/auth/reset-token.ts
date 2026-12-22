import { db } from '@/lib/db';
import { createHash } from 'crypto';
import { createOneTimeCode, verifyOneTimeCode } from './one-time-code';

const EXPIRY_MINUTES = 30;

// Legacy reset links use a SHA-256 hash; new email codes use bcrypt below.
const hashToken = (raw: string) => createHash('sha256').update(raw).digest('hex');

/** Creates a fresh, hashed reset code and invalidates earlier unused codes. */
export async function generateResetCode(email: string) {
  await db.passwordResetToken.updateMany({
    where: { email, used: false },
    data: { used: true },
  });

  const { code, hash, expiresAt } = await createOneTimeCode(EXPIRY_MINUTES * 60 * 1000);

  await db.passwordResetToken.create({
    data: { token: hash, email, expiresAt },
  });

  return { code, expiresAt };
}

/** Uses up a reset code once, only for the email address that requested it. */
export async function consumeResetCode(email: string, code: string): Promise<boolean> {
  const record = await db.passwordResetToken.findFirst({
    where: { email, used: false, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
    select: { token: true },
  });
  const matches = await verifyOneTimeCode(code, record?.token);
  if (!record || !matches) return false;

  const claimed = await db.passwordResetToken.updateMany({
    where: { email, token: record.token, used: false, expiresAt: { gt: new Date() } },
    data: { used: true },
  });
  return claimed.count === 1;
}

/**
 * Uses up a reset token: returns the email it belongs to, or null when it is
 * unknown, used or expired. Retained for reset links issued before code-based
 * recovery was introduced. Atomic, so the same link can't reset twice even
 * when clicked twice at the same moment.
 */
export async function consumeResetToken(token: string): Promise<string | null> {
  const hashed = hashToken(token);
  const claimed = await db.passwordResetToken.updateMany({
    where: { token: hashed, used: false, expiresAt: { gt: new Date() } },
    data: { used: true },
  });
  if (claimed.count !== 1) return null;
  const record = await db.passwordResetToken.findUnique({ where: { token: hashed }, select: { email: true } });
  return record?.email ?? null;
}
