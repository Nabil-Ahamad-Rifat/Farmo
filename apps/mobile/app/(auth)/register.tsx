import { useState } from 'react';
import { View, Pressable, Linking } from 'react-native';
import { Link } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { registerSchema } from '@farm/shared-validation';
import { Text } from '@/src/components/ui/Text';
import { useSession } from '@/src/context/AuthContext';
import { GoogleSignInButton } from '@/src/components/GoogleSignInButton';
import { Button, FormError, TextField } from '@/src/components/ui';
import { API_URL, mobileApiClient } from '@/src/lib/apiClient';
import { colors } from '@/src/theme';
import { AuthShell } from './_layout';

export default function RegisterScreen() {
  const { signUp } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantName, setTenantName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [devVerificationUrl, setDevVerificationUrl] = useState('');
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
      setDevVerificationUrl(result.devVerificationUrl ?? '');
      setEmail(parsed.data.email);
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
      const result = await mobileApiClient.post<{ message?: string; devVerificationUrl?: string }>(
        '/api/auth/resend-verification',
        { email },
        'Could not resend verification email'
      );
      setDevVerificationUrl(result.devVerificationUrl ?? '');
      setResendMessage(result.message ?? 'If an account is awaiting verification, a new link will be sent.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setResending(false);
    }
  }

  async function openDevelopmentVerificationLink() {
    try {
      await Linking.openURL(new URL(devVerificationUrl, API_URL).toString());
    } catch {
      setError('Could not open the verification page. Please try the link again from your development server.');
    }
  }

  return (
    <AuthShell>
      {submitted ? (
        <View className="mt-8 items-center">
          <View className="h-14 w-14 items-center justify-center rounded-full border border-brand-200 bg-brand-50">
            <CheckCircle2 size={28} color={colors.brand700} />
          </View>
          <Text className="mt-4 text-xl font-bold text-ink">Verify your email</Text>
          <Text className="mt-2 text-center text-sm text-slate-500">
            We sent a verification link to <Text className="font-medium text-ink">{email}</Text>. Open it in your email app, then return here to sign in.
          </Text>
          {devVerificationUrl ? (
            <>
              <Text className="mt-3 text-center text-xs text-amber-700">Email is not configured on this development server.</Text>
              <Button label="Open Verification Page" size="md" onPress={openDevelopmentVerificationLink} className="mt-4 w-full" />
            </>
          ) : (
            <Text className="mt-3 text-center text-xs text-slate-500">The link expires in 1 hour. Check your spam folder if it does not arrive.</Text>
          )}
          {error ? <View className="mt-3 w-full"><FormError message={error} /></View> : null}
          <Button
            label={resending ? 'Sending...' : 'Resend verification email'}
            size="md"
            loading={resending}
            onPress={resendVerification}
            className="mt-4 w-full"
          />
          {resendMessage ? <Text className="mt-3 text-center text-sm text-slate-500">{resendMessage}</Text> : null}
          <View className="mt-6 flex-row justify-center gap-1">
            <Text className="text-sm text-slate-500">Already verified?</Text>
            <Link href="/(auth)/login" asChild>
              <Pressable accessibilityRole="link">
                <Text className="text-sm font-semibold text-brand-700">Sign in</Text>
              </Pressable>
            </Link>
          </View>
          <Pressable onPress={() => setSubmitted(false)} className="mt-4" accessibilityRole="button">
            <Text className="text-sm font-semibold text-slate-600">Use a different email</Text>
          </Pressable>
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

      <View className="mt-6 gap-5">
        <GoogleSignInButton onError={setError} />
        <View className="flex-row items-center">
          <View className="flex-1 border-t border-line" />
          <Text className="mx-3 text-xs font-medium text-slate-500">or sign up with email</Text>
          <View className="flex-1 border-t border-line" />
        </View>
      </View>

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
        <TextField label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry autoComplete="new-password" />
        <TextField label="Farm name" value={tenantName} onChangeText={setTenantName} placeholder="e.g. Amdad Dairy Farm" autoCapitalize="words" />

        <Button
          label={loading ? 'Sending...' : 'Send Verification Email'}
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
