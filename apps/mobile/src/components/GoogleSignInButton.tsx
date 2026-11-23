import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/src/components/ui/Text';
import { getNativeGoogleIdToken, isGoogleSignInConfigured, useGoogleAuthRequest } from '@/src/lib/googleAuth';
import { useSession } from '@/src/context/AuthContext';

interface Props {
  onError: (message: string) => void;
}

// Split so useGoogleAuthRequest() (and the AuthRequest it builds) is never
// invoked at all when no Google client ID is configured — see the warning
// in src/lib/googleAuth.ts. isGoogleSignInConfigured is a module-level
// constant from build-time env vars, so it can't change between renders,
// making this early return safe despite normally being a rules-of-hooks
// violation.
export function GoogleSignInButton({ onError }: Props) {
  if (!isGoogleSignInConfigured) {
    return (
      <View className="min-h-12 items-center justify-center rounded-control border border-line bg-slate-50 px-4 py-3">
        <Text className="text-center text-sm text-slate-500">
          Google sign-in is not configured for this build.
        </Text>
      </View>
    );
  }
  if (Platform.OS === 'android') {
    return <GoogleSignInButtonAndroid onError={onError} />;
  }
  return <GoogleSignInButtonInner onError={onError} />;
}

function GoogleSignInButtonInner({ onError }: Props) {
  const { signInWithGoogle } = useSession();
  const [request, response, promptAsync] = useGoogleAuthRequest();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!response) return;
    if (response.type === 'error') {
      onError(response.error?.message || response.params.error_description || 'Google sign-in could not be completed.');
      return;
    }
    if (response.type !== 'success') return;

    const idToken = response.params.id_token || response.authentication?.idToken;
    if (!idToken) {
      onError('Google did not return a usable credential. Please try again.');
      return;
    }
    // Synchronous — must flip the button into its spinner state the instant
    // Google hands back a credential, not the derived-state anti-pattern
    // this rule targets.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    signInWithGoogle(idToken)
      .catch((err: unknown) => onError((err as Error).message))
      .finally(() => setLoading(false));
    // signInWithGoogle/onError are stable enough for this one-shot effect;
    // re-running on every render would re-fire the sign-in call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  async function handlePress() {
    onError('');
    try {
      const result = await promptAsync();
      if (result.type === 'error') {
        onError(result.error?.message || result.params.error_description || 'Google sign-in could not be completed.');
      }
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Google sign-in could not be started.');
    }
  }

  return <GoogleButton onPress={handlePress} disabled={!request || loading} busy={loading || !request} />;
}

function GoogleSignInButtonAndroid({ onError }: Props) {
  const { signInWithGoogle } = useSession();
  const [loading, setLoading] = useState(false);

  async function handlePress() {
    onError('');
    setLoading(true);
    try {
      const idToken = await getNativeGoogleIdToken();
      if (idToken) await signInWithGoogle(idToken);
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Google sign-in could not be completed.');
    } finally {
      setLoading(false);
    }
  }

  return <GoogleButton onPress={handlePress} disabled={loading} busy={loading} />;
}

function GoogleButton({
  onPress,
  disabled,
  busy,
}: {
  onPress: () => void;
  disabled: boolean;
  busy: boolean;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      accessibilityState={{ disabled, busy }}
      className="h-12 flex-row items-center justify-center gap-2 rounded-control border border-line bg-white px-4 disabled:opacity-60"
    >
      <GoogleMark />
      <Text className="text-sm font-semibold text-ink">Continue with Google</Text>
      {busy ? <ActivityIndicator size="small" color="#5f6368" /> : null}
    </Pressable>
  );
}

function GoogleMark() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M24 5a19 19 0 0 1 19 19H24" fill="none" stroke="#4285F4" strokeWidth={7} />
      <Path d="M43 24A19 19 0 0 1 24 43" fill="none" stroke="#34A853" strokeWidth={7} />
      <Path d="M24 43A19 19 0 0 1 5 24" fill="none" stroke="#FBBC05" strokeWidth={7} />
      <Path d="M5 24A19 19 0 0 1 24 5" fill="none" stroke="#EA4335" strokeWidth={7} />
      <Path d="M24 24h19" fill="none" stroke="#4285F4" strokeWidth={7} />
    </Svg>
  );
}
