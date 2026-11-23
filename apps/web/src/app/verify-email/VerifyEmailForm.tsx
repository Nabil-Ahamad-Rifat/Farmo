"use client";

import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import { ArrowRight, CheckCircle2, CircleAlert, LoaderCircle, MailCheck } from 'lucide-react';

type VerificationStatus = 'ready' | 'verifying' | 'verified' | 'error';

export default function VerifyEmailForm({ token }: { token: string }) {
  const [status, setStatus] = useState<VerificationStatus>(token ? 'ready' : 'error');
  const [error, setError] = useState(token ? '' : 'This verification link is missing or invalid.');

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

  const isVerified = status === 'verified';
  const isError = status === 'error';
  const isVerifying = status === 'verifying';

  return (
    <AuthShell>
      <section className="mx-auto w-full max-w-[420px] py-8 text-center" aria-live="polite">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border ${
          isVerified
            ? 'border-brand-200 bg-brand-50 text-brand-700'
            : isError
              ? 'border-red-200 bg-red-50 text-red-600'
              : 'border-brand-200 bg-brand-50 text-brand-700'
        }`}>
          {isVerified ? (
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          ) : isError ? (
            <CircleAlert className="h-8 w-8" aria-hidden="true" />
          ) : (
            <MailCheck className="h-8 w-8" aria-hidden="true" />
          )}
        </div>

        <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-brand-700">
          {isVerified ? 'Email confirmed' : isError ? 'Verification needed' : 'Farm Manager account'}
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
          {isVerified
            ? "You're all set"
            : isError
              ? 'This link can’t be used'
              : 'Confirm your email'}
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-500">
          {isVerified
            ? 'Your email is verified and your account is ready. Sign in to start managing your farm.'
            : isError
              ? 'This verification link may have expired or already been used. Return to registration to request a fresh link.'
              : 'One quick step to activate your account. Confirm that this is your email address to continue.'}
        </p>

        {error ? (
          <div
            role="alert"
            className="mt-6 rounded-control border border-red-200 bg-red-50 px-4 py-3 text-left text-sm leading-5 text-red-700"
          >
            {error}
          </div>
        ) : null}

        {!isError && !isVerified ? (
          <>
            <button
              type="button"
              onClick={verifyEmail}
              disabled={isVerifying}
              className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-control bg-ink px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-wait disabled:opacity-70"
            >
              {isVerifying ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Confirming email...
                </>
              ) : (
                <>
                  Verify email
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
            <p className="mt-4 text-xs text-slate-400">This link can only be used once and expires in 1 hour.</p>
          </>
        ) : isVerified ? (
          <Link
            href="/login"
            className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-control bg-ink px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            Continue to sign in
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <Link
            href="/register"
            className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-control bg-ink px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            Back to registration
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}

        <p className="mt-6 text-sm text-slate-500">
          {isVerified ? 'Already in the app?' : 'Need a different option?'}{' '}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Sign in
          </Link>
        </p>
      </section>
    </AuthShell>
  );
}
