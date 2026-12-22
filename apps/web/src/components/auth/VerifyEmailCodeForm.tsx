"use client";

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

type Props = {
  initialEmail?: string;
  devVerificationCode?: string;
  onChangeEmail?: () => void;
};

export default function VerifyEmailCodeForm({
  initialEmail = '',
  devVerificationCode: initialDevCode = '',
  onChangeEmail,
}: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [devVerificationCode, setDevVerificationCode] = useState(initialDevCode);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);

  async function verifyEmail(event: FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), code }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not verify this email.');
      setVerified(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify this email.');
    } finally {
      setLoading(false);
    }
  }

  async function resendVerification() {
    setError('');
    setMessage('');
    setResending(true);
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not resend verification code.');
      setDevVerificationCode(typeof data.devVerificationCode === 'string' ? data.devVerificationCode : '');
      setCode('');
      setMessage(data.message || 'If an account is awaiting verification, a new code will be sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification code.');
    } finally {
      setResending(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-[420px] py-8 text-center" aria-live="polite">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-brand-200 bg-brand-50 text-brand-700">
        <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-ink">
        {verified ? 'Email verified' : 'Verify your email'}
      </h1>
      {verified ? (
        <>
          <p className="mt-2 text-sm text-slate-500">Your account is ready. Sign in to start managing your farm.</p>
          <Link
            href="/login"
            className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-control bg-ink px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700"
          >
            Continue to sign in
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-slate-500">
            {devVerificationCode
              ? 'Email delivery is not configured on this development server. Use the development code below.'
              : initialEmail
                ? <>We sent a 6-digit verification code to <span className="font-medium text-ink">{email}</span>.</>
                : 'Enter the email address you registered with and the 6-digit code from your email.'}
          </p>

          {initialEmail ? null : (
            <div className="mt-6 text-left">
              <label htmlFor="verification-email" className="mb-1.5 block text-[13px] font-medium text-slate-700">
                Email address
              </label>
              <input
                id="verification-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              />
            </div>
          )}

          {devVerificationCode ? (
            <div className="mt-5 rounded-control border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Development verification code:{' '}
              <strong className="font-mono text-lg tracking-[0.2em]">{devVerificationCode}</strong>
            </div>
          ) : null}

          {error ? (
            <div role="alert" className="mt-4 rounded-control border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          <form onSubmit={verifyEmail} className="mt-6 text-left">
            <label htmlFor="verification-code" className="mb-1.5 block text-[13px] font-medium text-slate-700">
              Verification code
            </label>
            <input
              id="verification-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-center font-mono text-xl tracking-[0.4em] text-ink shadow-sm focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10"
            />
            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-control bg-ink px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 disabled:cursor-wait disabled:opacity-70"
            >
              {loading ? 'Verifying...' : 'Verify email'}
            </button>
          </form>

          {message ? <p className="mt-3 text-sm text-slate-500">{message}</p> : null}
          <button
            type="button"
            onClick={resendVerification}
            disabled={resending || !email.trim()}
            className="mt-4 text-sm font-semibold text-brand-700 hover:underline disabled:opacity-50"
          >
            {resending ? 'Sending...' : 'Resend verification code'}
          </button>
          {onChangeEmail ? (
            <button
              type="button"
              onClick={onChangeEmail}
              className="mt-4 block w-full text-sm font-semibold text-slate-600 hover:text-ink"
            >
              Use a different email
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
