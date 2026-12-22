import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  consumeCode: vi.fn(),
  consumeToken: vi.fn(),
  findUser: vi.fn(),
  hashPassword: vi.fn(),
  updateUser: vi.fn(),
  revokeTokens: vi.fn(),
  invalidateResetTokens: vi.fn(),
  transaction: vi.fn(),
  checkRateLimit: vi.fn(async (key: string) => key.startsWith('reset-password:') || key.startsWith('reset-password-code:')),
}));

vi.mock('@/lib/auth/reset-token', () => ({
  consumeResetCode: mocks.consumeCode,
  consumeResetToken: mocks.consumeToken,
}));
vi.mock('@/lib/auth/password', () => ({ hashPassword: mocks.hashPassword }));
vi.mock('@/lib/auth/refreshToken', () => ({ notRevoked: { revokedAt: null } }));
vi.mock('@/lib/db', () => ({
  db: {
    user: { findUnique: mocks.findUser },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: mocks.checkRateLimit,
  getClientIp: () => '127.0.0.1',
  tooManyRequests: (message = 'Too many requests') => Response.json({ error: message }, { status: 429 }),
}));

import { POST } from './route';

const transactionContext = {
  user: { update: mocks.updateUser },
  refreshToken: { updateMany: mocks.revokeTokens },
  passwordResetToken: { updateMany: mocks.invalidateResetTokens },
};

function request(body: unknown) {
  return new NextRequest('http://localhost/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/auth/reset-password', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.consumeCode.mockResolvedValue(true);
    mocks.consumeToken.mockResolvedValue('owner@farm.com');
    mocks.findUser.mockResolvedValue({ id: 'user-id', tokenVersion: 3 });
    mocks.hashPassword.mockResolvedValue('hashed-password');
    mocks.checkRateLimit.mockResolvedValue(true);
    mocks.transaction.mockImplementation(async (callback: (tx: typeof transactionContext) => Promise<void>) =>
      callback(transactionContext));
  });

  it('resets the password with a one-time email code and revokes sessions', async () => {
    const response = await POST(request({
      email: 'Owner@Farm.com',
      code: '123456',
      newPassword: 'new-secure-password',
    }));

    expect(response.status).toBe(200);
    expect(mocks.consumeCode).toHaveBeenCalledWith('owner@farm.com', '123456');
    expect(mocks.updateUser).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      data: { password: 'hashed-password', tokenVersion: 4 },
    });
    expect(mocks.revokeTokens).toHaveBeenCalled();
    expect(mocks.invalidateResetTokens).toHaveBeenCalledWith({
      where: { email: 'owner@farm.com', used: false },
      data: { used: true },
    });
    expect(response.headers.get('set-cookie')).toContain('token=');
  });

  it('rejects a wrong code without changing the account', async () => {
    mocks.consumeCode.mockResolvedValue(false);

    const response = await POST(request({
      email: 'owner@farm.com',
      code: '000000',
      newPassword: 'new-secure-password',
    }));

    expect(response.status).toBe(400);
    expect(mocks.findUser).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('limits code attempts by email', async () => {
    mocks.checkRateLimit.mockImplementation(async (key: string) => !key.startsWith('reset-password-code:'));

    const response = await POST(request({
      email: 'owner@farm.com',
      code: '123456',
      newPassword: 'new-secure-password',
    }));

    expect(response.status).toBe(429);
    expect(mocks.consumeCode).not.toHaveBeenCalled();
  });

  it('continues to accept previously issued reset links', async () => {
    const response = await POST(request({ token: 'legacy-link-token', newPassword: 'new-secure-password' }));

    expect(response.status).toBe(200);
    expect(mocks.consumeToken).toHaveBeenCalledWith('legacy-link-token');
    expect(mocks.consumeCode).not.toHaveBeenCalled();
  });
});
