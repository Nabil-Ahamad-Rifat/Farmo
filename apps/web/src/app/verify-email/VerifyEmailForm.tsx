"use client";

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import { CheckCircle2 } from 'lucide-react';

export default function VerifyEmailForm({ token }: { token: string }) {
  const [status, setStatus] = useState<'ready' | 'verifying' | 'verified' | 'error'>(
    token ? 'ready' : 'error'
  );
  const [error, setError] = useState(token ? '' : 'This verification link is missing or invalid.');
  const [email, setEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [devVerificationUrl, setDevVerificationUrl] = useState('');

  async function verifyEmail() {
    setStatus('verifying');
    setError('');
    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not verify this email.');
      setStatus('verified');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify this email.');
      setStatus('error');
    }
  }

  async function resendVerification(event: FormEvent) {
    event.preventDefault();
    setError('');
    setResendMessage('');
    setResending(true);
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not request a new verification link.');
      setDevVerificationUrl(typeof data.devVerificationUrl === 'string' ? data.devVerificationUrl : '');
      setResendMessage(data.message || 'If an account is awaiting verification, a new link will be sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request a new verification link.');
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell>
      <div className="mt-8 text-center" aria-live="polite">
        {status === 'verified' ? (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-brand-200 bg-brand-50">
              <CheckCircle2 className="h-7 w-7 text-brand-700" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-ink">Email verified</h1>
            <p className="mt-2 text-sm text-slate-500">Your account is ready. Return to the app or sign in on the web.</p>
            <Link
              href="/login"
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-control bg-ink px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700"
            >
              Sign in
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold text-ink">
              {status === 'ready' || status === 'verifying' ? 'Confirm your email address' : 'Verification link unavailable'}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {status === 'ready' || status === 'verifying'
                ? 'Confirm below to activate your Farm Manager account. This link can be used once.'
                : 'The link may have expired or already been used. Request a new one to continue.'}
            </p>
            {error && (
              <div className="mt-4 rounded-control border border-red-200 bg-red-50 px-3.5 py-3 text-left text-sm font-medium text-red-700">
                {error}
              </div>
            )}
            {status === 'ready' || status === 'verifying' ? (
              <button
                type="button"
                onClick={verifyEmail}
                disabled={status === 'verifying'}
                className="mt-6 h-11 w-full rounded-control bg-ink px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 disabled:opacity-50"
              >
                {status === 'verifying' ? 'Verifying...' : 'Verify email'}
              </button>
            ) : null}
            <form onSubmit={resendVerification} className="mt-6 space-y-3 text-left">
              <label htmlFor="verification-email" className="block text-[13px] font-medium text-slate-700">Email Address</label>
              <input
                id="verification-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              />
              <button
                type="submit"
                disabled={resending}
                className="h-11 w-full rounded-control border border-line bg-white px-4 text-sm font-semibold text-ink shadow-sm hover:bg-slate-50 disabled:opacity-50"
              >
                {resending ? 'Sending...' : 'Send a new verification link'}
              </button>
            </form>
            {resendMessage ? <p className="mt-3 text-sm text-slate-500">{resendMessage}</p> : null}
            {devVerificationUrl ? (
              <Link href={devVerificationUrl} className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline">
                Open development verification link
              </Link>
            ) : null}
            <p className="mt-6 text-sm text-slate-500">
              <Link href="/login" className="font-semibold text-brand-700 hover:underline">Back to sign in</Link>
            </p>
          </>
        )}
      </div>
    </AuthShell>
  );
}
