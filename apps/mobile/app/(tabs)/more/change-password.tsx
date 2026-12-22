import { ChangePasswordCard } from '@/src/components/settings/ChangePasswordCard';
import { KeyboardAwareScrollView, PageHeader } from '@/src/components/ui';

export default function ChangePasswordScreen() {
  return (
    <KeyboardAwareScrollView className="flex-1 bg-surface" contentContainerClassName="gap-5 p-4 pb-10" keyboardShouldPersistTaps="handled">
      <PageHeader
        eyebrow="Settings"
        title="Change password"
        subtitle="Enter your current password and choose a new one."
      />
      <ChangePasswordCard />
    </KeyboardAwareScrollView>
  );
}
