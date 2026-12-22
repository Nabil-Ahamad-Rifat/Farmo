import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';

let dummyCodeHash: Promise<string> | undefined;

export async function createOneTimeCode(lifetimeMs: number) {
  const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
  return {
    code,
    hash: await bcrypt.hash(code, 12),
    expiresAt: new Date(Date.now() + lifetimeMs),
  };
}

export async function verifyOneTimeCode(code: string, codeHash?: string): Promise<boolean> {
  if (codeHash && /^\$2[aby]\$\d{2}\$/.test(codeHash)) return bcrypt.compare(code, codeHash);
  dummyCodeHash ??= bcrypt.hash('farmo-invalid-verification-code', 12);
  await bcrypt.compare(code, await dummyCodeHash);
  return false;
}
