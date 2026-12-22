import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import ChangePasswordCard from '@/components/settings/ChangePasswordCard';

export default function ChangePasswordPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/dashboard/settings"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to settings
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-ink">Change password</h1>
        <p className="mt-1 text-sm text-slate-500">Enter your current password and choose a new one.</p>
      </div>
      <ChangePasswordCard />
    </div>
  );
}
