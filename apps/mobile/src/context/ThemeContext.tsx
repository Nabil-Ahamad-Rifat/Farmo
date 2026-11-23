import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { useColorScheme } from 'nativewind';
import { kvGet, kvSet } from '@/src/lib/kv';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
}

const STORAGE_KEY = 'theme-mode';
const ThemeContext = createContext<ThemeContextValue | null>(null);

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const { colorScheme, setColorScheme } = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    let active = true;
    kvGet(STORAGE_KEY)
      .then((row) => {
        if (!active) return;
        const stored: unknown = row ? JSON.parse(row.json) : null;
        if (isThemeMode(stored)) {
          setModeState(stored);
          setColorScheme(stored);
        } else {
          setColorScheme('system');
        }
      })
      .catch((error: unknown) => {
        console.error('Could not load the saved theme preference:', error);
        if (active) setColorScheme('system');
      });

    return () => {
      active = false;
    };
  }, [setColorScheme]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    setColorScheme(nextMode);
    kvSet(STORAGE_KEY, JSON.stringify(nextMode)).catch((error: unknown) => {
      console.error('Could not save the theme preference:', error);
    });
  }, [setColorScheme]);

  const resolvedTheme: ResolvedTheme = colorScheme === 'dark' ? 'dark' : 'light';
  const value = useMemo(() => ({ mode, resolvedTheme, setMode }), [mode, resolvedTheme, setMode]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useThemeMode() {
  const value = use(ThemeContext);
  if (!value) throw new Error('useThemeMode must be used within a ThemeProvider');
  return value;
}
