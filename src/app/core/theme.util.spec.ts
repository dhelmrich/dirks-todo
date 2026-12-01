import { accentText, applyTheme, isAppTheme } from './theme.util';

describe('theme util', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('ion-palette-dark');
    document.documentElement.style.removeProperty('color-scheme');
  });

  it('maps every list accent to its readable text token', () => {
    expect(accentText('#5fd3a8')).toBe('var(--app-accent-text)');
    expect(accentText('#F2B45C')).toBe('var(--app-amber-text)');
    expect(accentText('#e4788b')).toBe('var(--app-rose-text)');
    expect(accentText('#9d9be8')).toBe('var(--app-violet-text)');
    expect(accentText('#7fb7e8')).toBe('var(--app-blue-text)');
    expect(accentText('#c9a66b')).toBe('var(--app-bronze-text)');
  });

  it('falls back to the accent token or the raw colour', () => {
    expect(accentText(undefined)).toBe('var(--app-accent-text)');
    expect(accentText('')).toBe('var(--app-accent-text)');
    expect(accentText('#123456')).toBe('#123456');
  });

  it('only accepts the two shipped themes', () => {
    expect(isAppTheme('dark')).toBe(true);
    expect(isAppTheme('light')).toBe(true);
    expect(isAppTheme('sepia')).toBe(false);
    expect(isAppTheme(undefined)).toBe(false);
  });

  it('writes the data attribute, the Ionic palette class and color-scheme', () => {
    applyTheme('light');
    const root = document.documentElement;
    expect(root.dataset['theme']).toBe('light');
    expect(root.style.colorScheme).toBe('light');
    expect(root.classList.contains('ion-palette-dark')).toBe(false);

    applyTheme('dark');
    expect(root.dataset['theme']).toBe('dark');
    expect(root.style.colorScheme).toBe('dark');
    expect(root.classList.contains('ion-palette-dark')).toBe(true);
  });
});
