import { safeGet, safeSet } from './storage';

export type Theme = 'dark' | 'light';

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

/** Browser UI colour per theme (matches --bg in tokens.css and the head script). */
export const THEME_COLOR: Record<Theme, string> = { dark: '#0a0a0a', light: '#f1f1ee' };

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  safeSet('local', 'theme', theme);
  window.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}

export function toggleTheme(): Theme {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

export function storedTheme(): Theme | null {
  const v = safeGet('local', 'theme');
  return v === 'light' || v === 'dark' ? v : null;
}
