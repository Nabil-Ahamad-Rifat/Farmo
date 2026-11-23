import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createHash } from 'node:crypto';

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  existingUser: false,
  pending: null as null | {
    id: string;
    name: string;
    email: string;
    password: string;
    tenantName: string | null;
    tokenHash: string;
    expiresAt: Date;
    used: boolean;
  },
  createdTenant: vi.fn(),
  createdUser: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ db: { $transaction: mocks.transaction } }));
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn(async () => true),
  getClientIp: () => '127.0.0.1',
  tooManyRequests: (message: string) => Response.json({ error: message }, { status: 429 }),
}));

import { POST } from './route';

const token = 'a'.repeat(64);
const tokenHash = createHash('sha256').update(token).digest('hex');

function request(value: string) {
  return new NextRequest('http://localhost/api/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: value }),
  });
}

describe('POST /api/auth/verify-email', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.existingUser = false;
    mocks.pending = {
      id: 'pending-id',
      name: 'Karim',
      email: 'karim@example.com',
      password: 'stored-password-hash',
      tenantName: null,
      tokenHash,
      expiresAt: new Date(Date.now() + 60_000),
      used: false,
    };

    const tx = {
      pendingRegistration: {
        findUnique: vi.fn(async () => mocks.pending),
        updateMany: vi.fn(async ({ where, data }: {
          where: { id: string; tokenHash: string; used: boolean; expiresAt: { gt: Date } };
          data: { used: boolean; expiresAt: Date };
        }) => {
          if (!mocks.pending
            || mocks.pending.id !== where.id
            || mocks.pending.tokenHash !== where.tokenHash
            || mocks.pending.used !== where.used
            || mocks.pending.expiresAt <= where.expiresAt.gt) {
            return { count: 0 };
          }
          mocks.pending.used = data.used;
          mocks.pending.expiresAt = data.expiresAt;
          return { count: 1 };
        }),
      },
      user: {
        findUnique: vi.fn(async () => mocks.existingUser ? { id: 'existing-user' } : null),
        create: mocks.createdUser,
      },
      tenant: {
        create: mocks.createdTenant,
      },
    };

    mocks.transaction.mockImplementation(async (callback: (value: typeof tx) => Promise<string>) => callback(tx));
    mocks.createdTenant.mockResolvedValue({ id: 'tenant-id' });
    mocks.createdUser.mockResolvedValue({ id: 'user-id' });
  });

  it('does not create a second account when the email is already registered', async () => {
    mocks.existingUser = true;

    const response = await POST(request(token));

    expect(response.status).toBe(409);
    expect(mocks.createdTenant).not.toHaveBeenCalled();
    expect(mocks.createdUser).not.toHaveBeenCalled();
  });

  it('creates the user and farm only once for a valid, unused token', async () => {
    const response = await POST(request(token));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: 'Email verified. You can now sign in.' });
    expect(mocks.createdTenant).toHaveBeenCalledWith({ data: { name: "Karim's Farm" } });
    expect(mocks.createdTenant).toHaveBeenCalledTimes(1);
    expect(mocks.createdUser).toHaveBeenCalledWith({
      data: {
        name: 'Karim',
        email: 'karim@example.com',
        password: 'stored-password-hash',
        role: 'owner',
        tenantId: 'tenant-id',
      },
    });
    expect(mocks.pending?.used).toBe(true);

    const secondResponse = await POST(request(token));
    expect(secondResponse.status).toBe(400);
    expect(mocks.createdUser).toHaveBeenCalledTimes(1);
  });

  it('does not create an account for an expired token', async () => {
    if (mocks.pending) mocks.pending.expiresAt = new Date(Date.now() - 1);

    const response = await POST(request(token));

    expect(response.status).toBe(400);
    expect(mocks.createdTenant).not.toHaveBeenCalled();
    expect(mocks.createdUser).not.toHaveBeenCalled();
  });

  it('rejects malformed tokens without accessing registration data', async () => {
    const response = await POST(request('not-a-token'));

    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
