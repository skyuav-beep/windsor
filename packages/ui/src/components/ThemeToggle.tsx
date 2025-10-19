import { useEffect, useState } from 'react';
import { applyTheme, getInitialTheme, ThemeMode } from '../theme';

export interface ThemeToggleProps {
  fallback?: ThemeMode;
  onThemeChange?: (theme: ThemeMode) => void;
}

export const ThemeToggle = ({ fallback = 'dark', onThemeChange }: ThemeToggleProps) => {
  const [mode, setMode] = useState<ThemeMode>(() => getInitialTheme(fallback));

  useEffect(() => {
    applyTheme(mode);
    onThemeChange?.(mode);
  }, [mode, onThemeChange]);

  const next = mode === 'dark' ? 'light' : 'dark';

  return (
    <button type="button" onClick={() => setMode(next)}>
      {mode === 'dark' ? '🌙' : '☀'}
    </button>
  );
};

export default ThemeToggle;
