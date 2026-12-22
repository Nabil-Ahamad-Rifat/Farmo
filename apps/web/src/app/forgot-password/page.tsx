'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import { forgotPasswordSchema, resetPasswordCodeSchema } from '@farm/shared-validation';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [devResetCode, setDevResetCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function sendCode() {
    setError('');
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError('Enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: parsed.data.email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to send reset code');
      setEmail(parsed.data.email);
      setDevResetCode(typeof data.devResetCode === 'string' ? data.devResetCode : '');
      setStep('reset');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestCode(e: FormEvent) {
    e.preventDefault();
    await sendCode();
  }

  async function handleReset(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    const parsed = resetPasswordCodeSchema.safeParse({ email, code, newPassword });
    if (!parsed.success) {
      const passwordTooShort = parsed.error.issues.some((issue) => issue.path[0] === 'newPassword' && issue.code === 'too_small');
      setError(passwordTooShort ? 'Password must be at least 8 characters.' : 'Enter the 6-digit code from your email.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not reset password');
      setStep('done');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      {step === 'done' ? (
        <div className="mt-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-brand-200 bg-brand-50">
            <CheckCircle2 className="h-7 w-7 text-brand-700" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-ink">Password reset</h1>
          <p className="mt-2 text-sm text-slate-500">Your password has been updated. Sign in with your new password.</p>
          <Link
            href="/login"
            className="mt-6 inline-flex items-center gap-2 rounded-control border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink shadow-sm transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Link>
        </div>
      ) : step === 'reset' ? (
        <>
          <h1 className="mt-6 text-2xl font-bold tracking-tight text-ink">Enter your reset code</h1>
          <p className="mt-1 text-sm text-slate-500">
            If <span className="font-medium text-ink">{email}</span> is registered, a 6-digit code was sent to that email. It expires in 30 minutes.
          </p>

          {devResetCode ? (
            <div className="mt-4 rounded-control border border-amber-200 bg-amber-50 px-3.5 py-3 text-center">
              <p className="text-sm font-medium text-amber-800">Email is not configured on this development server.</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-[8px] text-amber-900">{devResetCode}</p>
            </div>
          ) : null}
          {error && (
            <div className="mt-4 rounded-control border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleReset} className="mt-6 space-y-4">
            <div>
              <label htmlFor="code" className="mb-1.5 block text-[13px] font-medium text-slate-700">6-digit code</label>
              <input
                id="code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 font-mono text-base tracking-[4px] text-ink shadow-sm placeholder:tracking-normal focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-[13px] font-medium text-slate-700">New password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={200}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="mb-1.5 block text-[13px] font-medium text-slate-700">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={200}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center rounded-control bg-ink px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 disabled:opacity-50"
            >
              {loading ? 'Updating...' : 'Set new password'}
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-1 text-center text-sm text-slate-500">
            <span>Didn&apos;t receive a code?</span>
            <button type="button" onClick={sendCode} disabled={loading} className="font-semibold text-brand-700 hover:underline disabled:opacity-50">
              Resend code
            </button>
          </div>
          <button type="button" onClick={() => { setStep('request'); setError(''); }} className="mx-auto mt-4 flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Use a different email
          </button>
        </>
      ) : (
        <>
          <h1 className="mt-6 text-2xl font-bold tracking-tight text-ink">Forgot your password?</h1>
          <p className="mt-1 text-sm text-slate-500">Enter your email and we&apos;ll send you a 6-digit reset code.</p>

          {error && (
            <div className="mt-4 rounded-control border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleRequestCode} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-slate-700">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="owner@farm.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-control border border-line bg-white py-2.5 pl-10 pr-3.5 text-base text-ink shadow-sm placeholder:text-slate-500 transition-colors focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-control bg-ink px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send reset code'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Remember your password?{' '}
            <Link href="/login" className="font-semibold text-brand-700 hover:underline">Back to sign in</Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
