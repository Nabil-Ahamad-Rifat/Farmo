"use client";

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import VerifyEmailCodeForm from '@/components/auth/VerifyEmailCodeForm';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', tenantName: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [devVerificationCode, setDevVerificationCode] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to start account registration');
      setSubmittedEmail(form.email.trim().toLowerCase());
      setDevVerificationCode(typeof data.devVerificationCode === 'string' ? data.devVerificationCode : '');
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      {submitted ? (
        <VerifyEmailCodeForm
          initialEmail={submittedEmail}
          devVerificationCode={devVerificationCode}
          onChangeEmail={() => {
            setSubmitted(false);
            setDevVerificationCode('');
            setError('');
          }}
        />
      ) : (
        <>

        <h1 className="mt-6 text-2xl font-bold tracking-tight text-ink">Create your account</h1>
        <p className="mt-1 text-sm text-slate-500">Set up your farm in a minute. You can add workers, animals and customers after.</p>

        {error && (
          <div className="mb-4 rounded-control border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="mb-1.5 block text-[13px] font-medium text-slate-700">Full Name</label>
            <input
              className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm placeholder:text-slate-500 transition-colors focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              id="name"
              name="name"
              autoComplete="name"
              placeholder="e.g. Mohammad Karim"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div>
            <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-slate-700">Email Address</label>
            <input
              className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm placeholder:text-slate-500 transition-colors focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              id="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-[13px] font-medium text-slate-700">Password</label>
            <div className="relative">
              <input
                className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 pr-12 text-base text-ink shadow-sm placeholder:text-slate-500 transition-colors focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
                id="password"
                name="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                type={showPassword ? 'text' : 'password'}
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-ink"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="tenantName" className="mb-1.5 block text-[13px] font-medium text-slate-700">Farm name</label>
            <input
              className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm placeholder:text-slate-500 transition-colors focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              id="tenantName"
              name="tenantName"
              autoComplete="organization"
              placeholder="e.g. Amdad Dairy Farm"
              value={form.tenantName}
              onChange={(e) => setForm({ ...form, tenantName: e.target.value })}
            />
          </div>

          <button
            className="flex w-full items-center justify-center gap-2 h-11 rounded-control bg-ink px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 disabled:opacity-50 mt-2"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Sending...' : 'Send Verification Code'}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Sign in
          </Link>
        </p>
        </>
      )}
      </AuthShell>
  );
}
