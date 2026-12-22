import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Link, router } from 'expo-router';
import { Text } from '@/src/components/ui/Text';
import { useSession } from '@/src/context/AuthContext';
import { Button, Card, FormError, TextField } from '@/src/components/ui';
import { mobileApiClient } from '@/src/lib/apiClient';

export function ChangePasswordCard() {
  const { signOut } = useSession();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function changePassword() {
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await mobileApiClient.post(
        '/api/auth/change-password',
        { currentPassword, newPassword },
        'Could not change your password'
      );
      await signOut();
      router.replace({ pathname: '/(auth)/login', params: { passwordChanged: '1' } });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="gap-4">
      <View>
        <Text className="text-lg font-bold text-ink">Change password</Text>
        <Text className="mt-1 text-sm text-slate-500">
          Changing your password signs you out on all devices. Google-only accounts can use Forgot password on the sign-in screen to set a password.
        </Text>
      </View>

      <FormError message={error} />
      <TextField
        label="Current password"
        value={currentPassword}
        onChangeText={setCurrentPassword}
        secureTextEntry
        autoComplete="current-password"
      />
      <TextField
        label="New password"
        value={newPassword}
        onChangeText={setNewPassword}
        secureTextEntry
        autoComplete="new-password"
        maxLength={200}
      />
      <TextField
        label="Confirm new password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry
        autoComplete="new-password"
        maxLength={200}
      />
      <Button
        label={loading ? 'Changing password...' : 'Change password'}
        size="lg"
        loading={loading}
        onPress={changePassword}
        className="w-full"
      />
      <View className="flex-row justify-center gap-1">
        <Text className="text-sm text-slate-500">Forgot your current password?</Text>
        <Link href="/(auth)/forgot-password" asChild>
          <Pressable accessibilityRole="link">
            <Text className="text-sm font-semibold text-brand-700">Reset it</Text>
          </Pressable>
        </Link>
      </View>
    </Card>
  );
}
