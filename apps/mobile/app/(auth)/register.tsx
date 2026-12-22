import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Link } from 'expo-router';
import { CheckCircle2, Eye, EyeOff } from 'lucide-react-native';
import { registerSchema } from '@farm/shared-validation';
import { Text } from '@/src/components/ui/Text';
import { useSession } from '@/src/context/AuthContext';
import { Button, FormError, TextField } from '@/src/components/ui';
import { mobileApiClient } from '@/src/lib/apiClient';
import { colors } from '@/src/theme';
import { AuthShell } from './_layout';

export default function RegisterScreen() {
  const { signUp } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [tenantName, setTenantName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [devVerificationCode, setDevVerificationCode] = useState('');
  const [code, setCode] = useState('');
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');

  async function handleSubmit() {
    setError('');
    const parsed = registerSchema.safeParse({ name, email, password, tenantName: tenantName || undefined });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(issue?.path[0] === 'password' ? 'Password must be at least 8 characters' : 'Name, a valid email, and password are required');
      return;
    }

    setLoading(true);
    try {
      const result = await signUp(parsed.data.name, parsed.data.email, parsed.data.password, parsed.data.tenantName);
      setDevVerificationCode(result.devVerificationCode ?? '');
      setEmail(parsed.data.email);
      setCode('');
      setVerified(false);
      setSubmitted(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function resendVerification() {
    setError('');
    setResendMessage('');
    setResending(true);
    try {
      const result = await mobileApiClient.post<{ message?: string; devVerificationCode?: string }>(
        '/api/auth/resend-verification',
        { email },
        'Could not resend verification code'
      );
      setDevVerificationCode(result.devVerificationCode ?? '');
      setCode('');
      setResendMessage(result.message ?? 'If an account is awaiting verification, a new code will be sent.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setResending(false);
    }
  }

  async function verifyEmail() {
    setError('');
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    setLoading(true);
    try {
      await mobileApiClient.post<{ message?: string }>(
        '/api/auth/verify-email',
        { email, code },
        'Could not verify this email'
      );
      setVerified(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      {submitted ? (
        <View className="mt-8 items-center">
          <View className="h-14 w-14 items-center justify-center rounded-full border border-brand-200 bg-brand-50">
            <CheckCircle2 size={28} color={colors.brand700} />
          </View>
          <Text className="mt-4 text-xl font-bold text-ink">{verified ? 'Email verified' : 'Verify your email'}</Text>
          {verified ? (
            <>
              <Text className="mt-2 text-center text-sm text-slate-500">Your account is ready. Sign in to start managing your farm.</Text>
              <Link href="/(auth)/login" asChild>
                <Pressable accessibilityRole="link" className="mt-6">
                  <Text className="text-sm font-semibold text-brand-700">Continue to sign in</Text>
                </Pressable>
              </Link>
            </>
          ) : (
            <>
              <Text className="mt-2 text-center text-sm text-slate-500">
                {devVerificationCode
                  ? 'Email delivery is not configured on this development server. Use the development code below.'
                  : <>We sent a 6-digit verification code to <Text className="font-medium text-ink">{email}</Text>.</>}
              </Text>
              {devVerificationCode ? (
                <Text className="mt-4 text-center text-sm text-amber-800">
                  Development verification code: <Text className="font-bold">{devVerificationCode}</Text>
                </Text>
              ) : null}
              {error ? <View className="mt-3 w-full"><FormError message={error} /></View> : null}
              <View className="mt-5 w-full gap-3">
                <TextField
                  label="Verification code"
                  value={code}
                  onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit code"
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  maxLength={6}
                />
                <Button label="Verify email" size="md" loading={loading} onPress={verifyEmail} className="w-full" />
                <Button
                  label={resending ? 'Sending...' : 'Resend verification code'}
                  size="md"
                  loading={resending}
                  onPress={resendVerification}
                  className="w-full"
                />
              </View>
              {resendMessage ? <Text className="mt-3 text-center text-sm text-slate-500">{resendMessage}</Text> : null}
              <Pressable onPress={() => setSubmitted(false)} className="mt-5" accessibilityRole="button">
                <Text className="text-sm font-semibold text-slate-600">Use a different email</Text>
              </Pressable>
            </>
          )}
        </View>
      ) : (
        <>
      <Text className="mt-6 text-2xl font-bold tracking-tight text-ink">Create your account</Text>
      <Text className="mt-1 text-sm text-slate-500">Set up your farm in a minute. You can add workers, animals and customers after.</Text>

      {error ? (
        <View className="mt-4">
          <FormError message={error} />
        </View>
      ) : null}

      <View className="mt-6 gap-4">
        <TextField label="Full Name" value={name} onChangeText={setName} placeholder="e.g. Mohammad Karim" autoCapitalize="words" autoComplete="name" />
        <TextField
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
        />
        <View>
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 8 characters"
            secureTextEntry={!showPassword}
            autoComplete="new-password"
            className="pr-12"
          />
          <Pressable
            onPress={() => setShowPassword((visible) => !visible)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2 top-7 z-10 h-11 w-10 items-center justify-center"
          >
            {showPassword ? <EyeOff size={18} color={colors.slate500} /> : <Eye size={18} color={colors.slate500} />}
          </Pressable>
        </View>
        <TextField label="Farm name" value={tenantName} onChangeText={setTenantName} placeholder="e.g. Amdad Dairy Farm" autoCapitalize="words" />

        <Button
          label={loading ? 'Sending...' : 'Send Verification Code'}
          size="lg"
          loading={loading}
          onPress={handleSubmit}
          className="mt-2"
        />
      </View>

      <View className="mt-6 flex-row justify-center gap-1">
        <Text className="text-sm text-slate-500">Already have an account?</Text>
        <Link href="/(auth)/login" asChild>
          <Pressable accessibilityRole="link">
            <Text className="text-sm font-semibold text-brand-700">Sign in</Text>
          </Pressable>
        </Link>
      </View>
        </>
      )}
    </AuthShell>
  );
}
