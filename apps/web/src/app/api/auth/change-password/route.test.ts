import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  findUser: vi.fn(),
  updateUser: vi.fn(),
  revokeTokens: vi.fn(),
  deleteResetTokens: vi.fn(),
  transaction: vi.fn(),
  verifyPassword: vi.fn(),
  hashPassword: vi.fn(),
  rateLimitUser: vi.fn(async () => true),
}));

vi.mock('@/lib/db', () => ({
  db: {
    user: { findUnique: mocks.findUser },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/middleware/withAuth', () => ({
  withAuth: (handler: (req: NextRequest, context: { userId: string }) => Promise<Response>) =>
    (req: NextRequest) => handler(req, { userId: 'user-id' }),
}));
vi.mock('@/lib/auth/password', () => ({
  verifyPassword: mocks.verifyPassword,
  hashPassword: mocks.hashPassword,
}));
vi.mock('@/lib/auth/refreshToken', () => ({
  notRevoked: { revokedAt: null },
}));
vi.mock('@/lib/rate-limit', () => ({
  rateLimitUser: mocks.rateLimitUser,
  tooManyRequests: (message: string) => Response.json({ error: message }, { status: 429 }),
}));

import { POST } from './route';

const transactionContext = {
  user: { update: mocks.updateUser },
  refreshToken: { updateMany: mocks.revokeTokens },
  passwordResetToken: { deleteMany: mocks.deleteResetTokens },
};

function request(body: unknown) {
  return new NextRequest('http://localhost/api/auth/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/auth/change-password', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findUser.mockResolvedValue({
      id: 'user-id',
      email: 'karim@example.com',
      password: 'current-hash',
      tokenVersion: 7,
    });
    mocks.verifyPassword.mockImplementation(async (password: string) => password === 'current-password');
    mocks.hashPassword.mockResolvedValue('new-password-hash');
    mocks.transaction.mockImplementation(async (callback: (tx: typeof transactionContext) => Promise<void>) =>
      callback(transactionContext));
  });

  it('updates the password, signs out all sessions, and clears reset links', async () => {
    const response = await POST(request({
      currentPassword: 'current-password',
      newPassword: 'new-secure-password',
    }), undefined);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: 'Password changed. Please sign in again.' });
    expect(mocks.updateUser).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      data: { password: 'new-password-hash', tokenVersion: 8 },
    });
    expect(mocks.revokeTokens).toHaveBeenCalled();
    expect(mocks.deleteResetTokens).toHaveBeenCalledWith({ where: { email: 'karim@example.com' } });
    expect(response.headers.get('set-cookie')).toContain('token=');
  });

  it('rejects an incorrect current password without changing the account', async () => {
    const response = await POST(request({
      currentPassword: 'wrong-password',
      newPassword: 'new-secure-password',
    }), undefined);

    expect(response.status).toBe(401);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('requires the new password to differ from the current password', async () => {
    const response = await POST(request({
      currentPassword: 'current-password',
      newPassword: 'current-password',
    }), undefined);

    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('directs Google-only accounts to the reset flow', async () => {
    mocks.findUser.mockResolvedValue({
      id: 'user-id',
      email: 'karim@example.com',
      password: null,
      tokenVersion: 0,
    });

    const response = await POST(request({
      currentPassword: 'current-password',
      newPassword: 'new-secure-password',
    }), undefined);

    expect(response.status).toBe(409);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('rejects short new passwords before reading the account', async () => {
    const response = await POST(request({
      currentPassword: 'current-password',
      newPassword: 'short',
    }), undefined);

    expect(response.status).toBe(400);
    expect(mocks.findUser).not.toHaveBeenCalled();
  });
});
