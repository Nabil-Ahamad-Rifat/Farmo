import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  createCode: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  db: { pendingRegistration: { findUnique: mocks.findUnique, updateMany: mocks.updateMany } },
}));
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn(async () => true),
  getClientIp: () => '127.0.0.1',
  tooManyRequests: (message: string) => Response.json({ error: message }, { status: 429 }),
}));
vi.mock('@/lib/auth/email-verification', () => ({
  createEmailVerificationCode: mocks.createCode,
  getEmailVerificationAppUrl: () => 'https://farmo.example',
  sendEmailVerification: mocks.sendEmail,
}));

import { POST } from './route';

function request() {
  return new NextRequest('https://farmo.example/api/auth/resend-verification', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'karim@example.com' }),
  });
}

describe('POST /api/auth/resend-verification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findUnique.mockResolvedValue({
      id: 'pending-id',
      tokenHash: 'old-code-hash',
      expiresAt: new Date(Date.now() - 60_000),
      used: false,
    });
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.createCode.mockResolvedValue({
      code: '012345',
      tokenHash: 'new-code-hash',
      expiresAt: new Date(Date.now() + 60_000),
    });
    mocks.sendEmail.mockResolvedValue(true);
  });

  it('resends a fresh code when the previous code has expired', async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      message: 'If an account is awaiting verification, a new code will be sent.',
    });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: 'pending-id', tokenHash: 'old-code-hash', used: false },
      data: { tokenHash: 'new-code-hash', expiresAt: expect.any(Date) },
    });
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      'karim@example.com',
      '012345',
      'https://farmo.example/verify-email',
    );
  });
});
