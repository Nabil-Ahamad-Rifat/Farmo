import AuthShell from '@/components/auth/AuthShell';
import VerifyEmailCodeForm from '@/components/auth/VerifyEmailCodeForm';

export const metadata = {
  title: 'Verify email | Farm Manager',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function VerifyEmailPage() {
  return (
    <AuthShell>
      <VerifyEmailCodeForm />
    </AuthShell>
  );
}
