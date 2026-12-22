import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { loginSchema } from '@farm/shared-validation';
import { Text } from '@/src/components/ui/Text';
import { useSession } from '@/src/context/AuthContext';
import { Button, FormError, TextField } from '@/src/components/ui';
import { colors } from '@/src/theme';
import { AuthShell } from './_layout';

export default function LoginScreen() {
  const { signIn } = useSession();
  const { passwordChanged } = useLocalSearchParams<{ passwordChanged?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError('');
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError('Enter a valid email and password.');
      return;
    }

    setLoading(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
      router.replace('/(tabs)');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <Text className="mt-6 text-2xl font-bold tracking-tight text-ink">Welcome back</Text>
      <Text className="mt-1 text-sm text-slate-500">Sign in to your farm management account.</Text>

      {passwordChanged === '1' ? (
        <View className="mt-4 rounded-control border border-brand-200 bg-brand-50 px-3.5 py-3">
          <Text className="text-sm font-medium text-brand-700">Password changed. Sign in with your new password.</Text>
        </View>
      ) : null}

      {error ? (
        <View className="mt-4">
          <FormError message={error} />
        </View>
      ) : null}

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
        />
        <View>
          <View className="absolute right-0 top-0 z-10">
            <Link href="/(auth)/forgot-password" asChild>
              <Pressable accessibilityRole="link">
                <Text className="text-[11px] font-semibold text-brand-700">Forgot password?</Text>
              </Pressable>
            </Link>
          </View>
          <View>
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry={!showPassword}
              autoComplete="password"
              onSubmitEditing={handleSubmit}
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
        </View>

        <Button label={loading ? 'Signing in...' : 'Continue to Dashboard'} size="lg" loading={loading} onPress={handleSubmit} className="mt-2" />
      </View>

      <View className="mt-6 flex-row justify-center gap-1">
        <Text className="text-sm text-slate-500">Don&apos;t have an account?</Text>
        <Link href="/(auth)/register" asChild>
          <Pressable accessibilityRole="link">
            <Text className="text-sm font-semibold text-brand-700">Create farm account</Text>
          </Pressable>
        </Link>
      </View>
    </AuthShell>
  );
}
