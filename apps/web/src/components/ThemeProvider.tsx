"use client";

import { createContext, use, useCallback, useEffect, useMemo, useSyncExternalStore, type PropsWithChildren } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = Exclude<ThemeMode, 'system'>;

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
}

const STORAGE_KEY = 'farm-manager-theme';
const PREFERENCE_EVENT = 'farm-manager-theme-change';
const ThemeContext = createContext<ThemeContextValue | null>(null);
let memoryPreference: ThemeMode = 'system';

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

function getThemePreference(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isThemeMode(stored)) {
      memoryPreference = stored;
      return stored;
    }
  } catch (error) {
    console.error('Could not read the saved theme preference:', error);
  }
  return memoryPreference;
}

function subscribeThemePreference(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(PREFERENCE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(PREFERENCE_EVENT, onChange);
  };
}

function subscribeSystemPreference(onChange: () => void) {
  const preference = window.matchMedia('(prefers-color-scheme: dark)');
  preference.addEventListener('change', onChange);
  return () => preference.removeEventListener('change', onChange);
}

function getSystemPreference(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(mode: ThemeMode, resolved: ResolvedTheme) {
  document.documentElement.dataset.theme = mode === 'system' ? resolved : mode;
  document.documentElement.dataset.themeMode = mode;
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const mode = useSyncExternalStore<ThemeMode>(subscribeThemePreference, getThemePreference, () => 'system');
  const systemTheme = useSyncExternalStore<ResolvedTheme>(subscribeSystemPreference, getSystemPreference, () => 'light');
  const resolvedTheme = mode === 'system' ? systemTheme : mode;

  useEffect(() => {
    applyTheme(mode, resolvedTheme);
  }, [mode, resolvedTheme]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    memoryPreference = nextMode;
    try {
      window.localStorage.setItem(STORAGE_KEY, nextMode);
    } catch (error) {
      console.error('Could not save the theme preference:', error);
    }
    applyTheme(nextMode, nextMode === 'system' ? getSystemPreference() : nextMode);
    window.dispatchEvent(new Event(PREFERENCE_EVENT));
  }, []);

  const value = useMemo(() => ({ mode, resolvedTheme, setMode }), [mode, resolvedTheme, setMode]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
  const value = use(ThemeContext);
  if (!value) throw new Error('useTheme must be used within a ThemeProvider');
  return value;
}
