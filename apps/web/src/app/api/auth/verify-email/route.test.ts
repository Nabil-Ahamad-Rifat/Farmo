import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';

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

const code = '012345';
let codeHash: string;

function request(email: string, value: string) {
  return new NextRequest('http://localhost/api/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code: value }),
  });
}

describe('POST /api/auth/verify-email', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    codeHash = await bcrypt.hash(code, 4);
    mocks.existingUser = false;
    mocks.pending = {
      id: 'pending-id',
      name: 'Karim',
      email: 'karim@example.com',
      password: 'stored-password-hash',
      tenantName: null,
      tokenHash: codeHash,
      expiresAt: new Date(Date.now() + 60_000),
      used: false,
    };

    const tx = {
      pendingRegistration: {
        findUnique: vi.fn(async ({ where }: { where: { email: string } }) =>
          mocks.pending?.email === where.email ? mocks.pending : null),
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

    const response = await POST(request('karim@example.com', code));

    expect(response.status).toBe(409);
    expect(mocks.createdTenant).not.toHaveBeenCalled();
    expect(mocks.createdUser).not.toHaveBeenCalled();
  });

  it('creates the user and farm only once for a valid, unused code', async () => {
    const response = await POST(request('karim@example.com', code));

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

    const secondResponse = await POST(request('karim@example.com', code));
    expect(secondResponse.status).toBe(400);
    expect(mocks.createdUser).toHaveBeenCalledTimes(1);
  });

  it('does not create an account for an expired code', async () => {
    if (mocks.pending) mocks.pending.expiresAt = new Date(Date.now() - 1);

    const response = await POST(request('karim@example.com', code));

    expect(response.status).toBe(400);
    expect(mocks.createdTenant).not.toHaveBeenCalled();
    expect(mocks.createdUser).not.toHaveBeenCalled();
  });

  it('rejects malformed codes without accessing registration data', async () => {
    const response = await POST(request('karim@example.com', 'not-a-code'));

    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('does not create an account when the code does not match the email', async () => {
    const response = await POST(request('karim@example.com', '999999'));

    expect(response.status).toBe(400);
    expect(mocks.createdTenant).not.toHaveBeenCalled();
    expect(mocks.createdUser).not.toHaveBeenCalled();
    expect(mocks.pending?.used).toBe(false);
  });

  it('does not verify a code against another email address', async () => {
    const response = await POST(request('other@example.com', code));

    expect(response.status).toBe(400);
    expect(mocks.createdTenant).not.toHaveBeenCalled();
    expect(mocks.createdUser).not.toHaveBeenCalled();
  });

  it('rejects pending records created by the previous link-based flow', async () => {
    if (mocks.pending) mocks.pending.tokenHash = 'a'.repeat(64);

    const response = await POST(request('karim@example.com', code));

    expect(response.status).toBe(400);
    expect(mocks.createdTenant).not.toHaveBeenCalled();
    expect(mocks.createdUser).not.toHaveBeenCalled();
  });
});
