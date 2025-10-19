export type ThemeMode = 'dark' | 'light' | 'system';

const STORAGE_KEY = 'adminTheme';

export const applyTheme = (theme: ThemeMode): void => {
  const nextTheme = theme === 'system' ? getSystemPrefers() : theme;
  document.documentElement.setAttribute('data-theme', nextTheme);
  localStorage.setItem(STORAGE_KEY, theme);
};

export const getInitialTheme = (fallback: ThemeMode = 'dark'): ThemeMode => {
  if (typeof window === 'undefined') {
    return fallback;
  }
  const stored = localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
  if (stored) {
    return stored;
  }
  return fallback === 'system' ? getSystemPrefers() : fallback;
};

const getSystemPrefers = (): ThemeMode => {
  if (typeof window === 'undefined') {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};
