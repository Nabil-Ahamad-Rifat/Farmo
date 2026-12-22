import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { KeyboardAwareScrollView } from '@/src/components/ui/KeyboardAwareScrollView';
import { ForgotPasswordForm } from '@/src/components/auth/ForgotPasswordForm';
import { colors } from '@/src/theme';

export default function ForgotPasswordScreen() {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-surface">
      <KeyboardAwareScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="flex-grow px-4 py-6"
        contentContainerStyle={{ backgroundColor: colors.surface }}
      >
        <View className="w-full max-w-[500px] self-center rounded-card border border-line bg-white p-5">
          <ForgotPasswordForm />
        </View>
      </KeyboardAwareScrollView>
    </KeyboardAvoidingView>
  );
}
