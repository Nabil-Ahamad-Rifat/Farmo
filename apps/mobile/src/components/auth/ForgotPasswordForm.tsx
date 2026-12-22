import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, CheckCircle2 } from 'lucide-react-native';
import { forgotPasswordSchema, resetPasswordCodeSchema } from '@farm/shared-validation';
import { Text } from '@/src/components/ui/Text';
import { useSession } from '@/src/context/AuthContext';
import { Button, FormError, TextField } from '@/src/components/ui';
import { mobileApiClient } from '@/src/lib/apiClient';
import { colors } from '@/src/theme';

export function ForgotPasswordForm() {
  const { user, signOut } = useSession();
  const [email, setEmail] = useState(user?.email ?? '');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devResetCode, setDevResetCode] = useState('');
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendCode() {
    setError('');
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError('Enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const result = await mobileApiClient.post<{ devResetCode?: string }>(
        '/api/auth/forgot-password',
        { email: parsed.data.email },
        'Failed to send reset code'
      );
      setEmail(parsed.data.email);
      setDevResetCode(result.devResetCode ?? '');
      setStep('reset');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword() {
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
      await mobileApiClient.post('/api/auth/reset-password', parsed.data, 'Could not reset password');
      if (user) {
        await signOut();
        router.replace({ pathname: '/(auth)/login', params: { passwordChanged: '1' } });
        return;
      }
      setStep('done');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function backToSignIn() {
    if (router.canGoBack()) router.back();
    else router.replace('/(auth)/login');
  }

  if (step === 'done') {
    return (
      <View className="mt-8 items-center">
        <View className="h-14 w-14 items-center justify-center rounded-full border border-brand-200 bg-brand-50">
          <CheckCircle2 size={28} color={colors.brand700} />
        </View>
        <Text className="mt-4 text-xl font-bold text-ink">Password reset</Text>
        <Text className="mt-2 text-center text-sm text-slate-500">Your password has been updated. Sign in with your new password.</Text>
        <Button label="Back to sign in" size="md" onPress={backToSignIn} className="mt-6 w-full" />
      </View>
    );
  }

  if (step === 'reset') {
    return (
      <>
        <Text className="mt-6 text-2xl font-bold tracking-tight text-ink">Enter your reset code</Text>
        <Text className="mt-1 text-sm text-slate-500">
          If {email} is registered, a 6-digit code was sent to that email. It expires in 30 minutes.
        </Text>

        {devResetCode ? (
          <View className="mt-4 rounded-control border border-amber-200 bg-amber-50 px-3.5 py-3">
            <Text className="text-sm font-medium text-amber-800">Email is not configured on this development server.</Text>
            <Text selectable className="mt-1 text-xl font-bold tracking-[6px] text-amber-900">{devResetCode}</Text>
          </View>
        ) : null}
        {error ? <View className="mt-4"><FormError message={error} /></View> : null}

        <View className="mt-6 gap-4">
          <TextField
            label="6-digit code"
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={6}
          />
          <TextField label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry autoComplete="new-password" maxLength={200} />
          <TextField label="Confirm new password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoComplete="new-password" maxLength={200} />
          <Button label={loading ? 'Updating...' : 'Set new password'} size="lg" loading={loading} onPress={resetPassword} className="mt-2" />
        </View>

        <View className="mt-5 flex-row flex-wrap justify-center gap-x-1">
          <Text className="text-sm text-slate-500">Didn&apos;t receive a code?</Text>
          <Pressable onPress={sendCode} disabled={loading} accessibilityRole="button">
            <Text className="text-sm font-semibold text-brand-700">Resend code</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => { setStep('request'); setError(''); }} className="mt-4 flex-row items-center justify-center gap-1.5" accessibilityRole="button">
          <ArrowLeft size={14} color={colors.slate500} />
          <Text className="text-sm font-semibold text-slate-600">Use a different email</Text>
        </Pressable>
      </>
    );
  }

  return (
    <>
      <Text className="mt-6 text-2xl font-bold tracking-tight text-ink">Forgot your password?</Text>
      <Text className="mt-1 text-sm text-slate-500">Enter your email and we&apos;ll send you a 6-digit reset code.</Text>
      {error ? <View className="mt-4"><FormError message={error} /></View> : null}
      <View className="mt-6 gap-4">
        <TextField
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          placeholder="owner@farm.com"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          onSubmitEditing={sendCode}
        />
        <Button label={loading ? 'Sending...' : 'Send reset code'} size="lg" loading={loading} onPress={sendCode} className="mt-2" />
      </View>
      {!user ? (
        <Pressable onPress={backToSignIn} className="mt-6 flex-row items-center justify-center gap-1.5" accessibilityRole="link">
          <ArrowLeft size={14} color={colors.slate500} />
          <Text className="text-sm font-semibold text-slate-600">Back to sign in</Text>
        </Pressable>
      ) : null}
    </>
  );
}
