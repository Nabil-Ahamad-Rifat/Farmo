"use client";

import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeMode } from './ThemeProvider';

const OPTIONS: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

export function ThemePicker() {
  const { mode, setMode } = useTheme();
  return (
    <div className="inline-flex rounded-control border border-line bg-surface p-1" role="group" aria-label="Color theme">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => setMode(value)}
          aria-pressed={mode === value}
          className={`inline-flex h-9 items-center gap-1.5 rounded-[7px] px-3 text-xs font-semibold transition-colors ${
            mode === value ? 'bg-white text-ink shadow-sm' : 'text-slate-500 hover:text-ink'
          }`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

export function ThemeToggleButton({ inverse = false }: { inverse?: boolean }) {
  const { mode, setMode } = useTheme();
  const nextMode: ThemeMode = mode === 'system' ? 'dark' : mode === 'dark' ? 'light' : 'system';
  const Icon = mode === 'dark' ? Moon : mode === 'light' ? Sun : Monitor;
  const nextLabel = nextMode === 'system' ? 'system theme' : `${nextMode} mode`;

  return (
    <button
      type="button"
      onClick={() => setMode(nextMode)}
      aria-label={`Current theme: ${mode}. Switch to ${nextLabel}`}
      title={`Theme: ${mode}`}
      className={`flex h-10 w-10 items-center justify-center rounded-control transition-colors ${
        inverse ? 'text-slate-200 hover:bg-white/10' : 'text-slate-500 hover:bg-surface hover:text-ink'
      }`}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
