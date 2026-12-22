"use client";

import { FormEvent, useState } from 'react';
import Link from 'next/link';

export default function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [changed, setChanged] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not change your password.');
      setChanged(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change your password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-card border border-line bg-white p-5 shadow-card">
      {changed ? (
        <>
          <h2 className="text-base font-bold text-ink">Password changed</h2>
          <p className="mt-1 text-sm text-slate-500">You have been signed out on all devices. Sign in again with your new password.</p>
          <Link href="/login" className="mt-4 inline-block text-sm font-semibold text-brand-700 hover:underline">
            Sign in
          </Link>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-slate-500">
            Changing your password signs you out on all devices. Google-only accounts can use Forgot password on the sign-in screen to set a password.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Forgot your current password?{' '}
            <Link href="/forgot-password" className="font-semibold text-brand-700 hover:underline">
              Reset it
            </Link>
            .
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="current-password" className="mb-1.5 block text-[13px] font-medium text-slate-700">
                Current password
              </label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={200}
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-[13px] font-medium text-slate-700">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={200}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="confirm-new-password" className="mb-1.5 block text-[13px] font-medium text-slate-700">
                Confirm new password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={200}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-base text-ink shadow-sm focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 sm:text-sm"
              />
            </div>

            {error ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="rounded-control bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-700 disabled:opacity-60"
            >
              {loading ? 'Changing password...' : 'Change password'}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
