/** The two palettes the app ships. Dark is the default. */
export type AppTheme = 'dark' | 'light';

export const THEME_STORAGE_VALUE_DEFAULT: AppTheme = 'dark';

/**
 * Accent fill → the CSS custom property holding its readable text variant.
 *
 * The app's list colours are a fixed palette, so a colour coming from a list,
 * a smart list or an orbit action can be mapped to a token instead of being
 * painted literally. The token then resolves per theme: dark keeps the bright
 * fill (pixel parity with the original design), light uses the darker ink.
 * An unknown colour is returned unchanged.
 */
const ACCENT_TEXT_TOKENS: Readonly<Record<string, string>> = {
  '#5fd3a8': 'var(--app-accent-text)',
  '#f2b45c': 'var(--app-amber-text)',
  '#e4788b': 'var(--app-rose-text)',
  '#9d9be8': 'var(--app-violet-text)',
  '#7fb7e8': 'var(--app-blue-text)',
  '#c9a66b': 'var(--app-bronze-text)',
};

export function isAppTheme(value: unknown): value is AppTheme {
  return value === 'dark' || value === 'light';
}

/** A colour that can be used as text on a surface or a tinted chip. */
export function accentText(accent: string | undefined | null): string {
  if (!accent) {
    return 'var(--app-accent-text)';
  }
  const key = accent.trim().toLowerCase();
  return ACCENT_TEXT_TOKENS[key] ?? accent;
}

/**
 * Applies a theme to the document: the `data-theme` attribute (the app token
 * layer), Ionic's dark palette class on `<html>`, the browser `color-scheme`
 * and the `theme-color`/`color-scheme` meta tags. Without the Ionic class the
 * overlays (action sheet, alert, popover) would stay on the light palette.
 */
export function applyTheme(theme: AppTheme, root: HTMLElement | null = null): void {
  if (typeof document === 'undefined') {
    return;
  }
  const html = root ?? document.documentElement;
  if (!html) {
    return;
  }
  const dark = theme === 'dark';
  html.dataset['theme'] = theme;
  html.style.colorScheme = theme;
  html.classList.toggle('ion-palette-dark', dark);

  const scheme = document.querySelector('meta[name="color-scheme"]');
  if (scheme) {
    scheme.setAttribute('content', theme);
  }
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute('content', dark ? '#0e1116' : '#f3f4f7');
  }
}
