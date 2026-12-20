// js/ui/theme.js
const STORAGE_KEY = 'ux_persona_theme';
const VALID_THEMES = ['light', 'dark', 'high-contrast'];

export function initTheme() {
  const saved = localStorage.getItem(STORAGE_KEY);
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const theme = VALID_THEMES.includes(saved) ? saved : (prefersDark ? 'dark' : 'light');
  applyTheme(theme);
  return theme;
}

export function applyTheme(theme) {
  if (!VALID_THEMES.includes(theme)) return;
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem(STORAGE_KEY, theme); } catch (_) { /* storage unavailable: theme still applies for this visit */ }
}

export function currentTheme() {
  const t = document.documentElement.getAttribute('data-theme');
  return VALID_THEMES.includes(t) ? t : 'light';
}
