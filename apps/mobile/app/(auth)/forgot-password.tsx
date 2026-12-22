import { ForgotPasswordForm } from '@/src/components/auth/ForgotPasswordForm';
import { AuthShell } from './_layout';

export default function ForgotPasswordScreen() {
  return (
    <AuthShell>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
