import { describe, expect, it } from 'vitest';
import { createOneTimeCode, verifyOneTimeCode } from './one-time-code';

describe('one-time email codes', () => {
  it('creates a six-digit code that can be verified against its hash', async () => {
    const now = Date.now();
    const { code, hash, expiresAt } = await createOneTimeCode(60_000);

    expect(code).toMatch(/^\d{6}$/);
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(now + 60_000);
    expect(await verifyOneTimeCode(code, hash)).toBe(true);
    expect(await verifyOneTimeCode(code === '000000' ? '000001' : '000000', hash)).toBe(false);
  });

  it('rejects missing and legacy non-bcrypt hashes', async () => {
    expect(await verifyOneTimeCode('123456')).toBe(false);
    expect(await verifyOneTimeCode('123456', 'legacy-reset-link-hash')).toBe(false);
  });
});
