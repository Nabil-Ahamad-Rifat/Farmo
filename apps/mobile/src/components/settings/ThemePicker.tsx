import { Monitor, Moon, Sun } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Text } from '@/src/components/ui/Text';
import { useThemeMode, type ThemeMode } from '@/src/context/ThemeContext';

const OPTIONS: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

export function ThemePicker() {
  const { mode, resolvedTheme, setMode } = useThemeMode();

  return (
    <View className="flex-row rounded-control border border-line bg-surface p-1" accessibilityRole="radiogroup">
      {OPTIONS.map(({ value, label, Icon }) => {
        const selected = mode === value;
        return (
          <Pressable
            key={value}
            onPress={() => setMode(value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            className={`min-h-10 flex-1 flex-row items-center justify-center gap-1.5 rounded-control px-2 ${
              selected ? 'bg-white shadow-sm' : ''
            }`}
          >
            <Icon size={15} color={selected ? (resolvedTheme === 'dark' ? '#6ee7b7' : '#047857') : resolvedTheme === 'dark' ? '#9aabc0' : '#64748b'} />
            <Text className={`text-xs font-semibold ${selected ? 'text-ink' : 'text-slate-500'}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
