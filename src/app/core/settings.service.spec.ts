import { TestBed } from '@angular/core/testing';

import {
  MAP_RADIUS_CHOICES,
  MAP_RADIUS_DEFAULT,
  MARGIN_MAX,
  SETTINGS_STORAGE_KEY,
  SettingsService,
  clampMargin,
  defaultSettings,
  loadSettings,
  sanitizeSettings,
} from './settings.service';

describe('SettingsService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.style.removeProperty('--app-margin-top');
    document.documentElement.style.removeProperty('--app-margin-bottom');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('ion-palette-dark');
    document.documentElement.style.removeProperty('color-scheme');
    TestBed.configureTestingModule({});
  });

  it('starts from the documented defaults', () => {
    TestBed.tick();
    const service = TestBed.inject(SettingsService);
    expect(service.settings()).toEqual({
      marginTop: 0,
      marginBottom: 0,
      theme: 'dark',
      soundEnabled: true,
      hapticsEnabled: true,
      notificationSound: true,
      notificationVibrate: true,
      defaultLeadMinutes: 0,
      mapDefaultRadius: 200,
      mapDefaultTrigger: 'arrive',
    });
    expect(defaultSettings()).toEqual(service.settings());
  });

  it('clamps margins to 0–48 in steps of 4', () => {
    expect(clampMargin(-20)).toBe(0);
    expect(clampMargin(50)).toBe(MARGIN_MAX);
    expect(clampMargin(48)).toBe(48);
    expect(clampMargin(6)).toBe(8);
    expect(clampMargin(5.9)).toBe(4);
    expect(clampMargin(Number.NaN)).toBe(0);
    expect(clampMargin(Number.POSITIVE_INFINITY)).toBe(0);

    const service = TestBed.inject(SettingsService);
    service.setMargin('top', 13);
    service.setMargin('bottom', 999);
    expect(service.settings().marginTop).toBe(12);
    expect(service.settings().marginBottom).toBe(MARGIN_MAX);
  });

  it('applies the margins as CSS custom properties', () => {
    const service = TestBed.inject(SettingsService);
    service.setMargin('top', 16);
    service.setMargin('bottom', 8);
    TestBed.tick();

    const root = document.documentElement;
    expect(root.style.getPropertyValue('--app-margin-top')).toBe('16px');
    expect(root.style.getPropertyValue('--app-margin-bottom')).toBe('8px');
  });

  it('applies the theme to the document and keeps the dark default', () => {
    const service = TestBed.inject(SettingsService);
    TestBed.tick();
    expect(service.settings().theme).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.documentElement.classList.contains('ion-palette-dark')).toBe(true);

    service.update({ theme: 'light' });
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.documentElement.classList.contains('ion-palette-dark')).toBe(false);
    expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toContain('"theme":"light"');

    // A stored theme survives a fresh load; an invalid one falls back to dark.
    expect(loadSettings().theme).toBe('light');
    expect(sanitizeSettings({ theme: 'sepia' }).theme).toBe('dark');
  });

  it('persists updates and reloads them', () => {
    const service = TestBed.inject(SettingsService);
    service.update({ soundEnabled: false, defaultLeadMinutes: 15 });
    TestBed.tick();

    const stored = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    expect(stored['soundEnabled']).toBe(false);
    expect(stored['defaultLeadMinutes']).toBe(15);
    expect(loadSettings().soundEnabled).toBe(false);
    expect(loadSettings().defaultLeadMinutes).toBe(15);
  });

  it('reset restores the defaults and clears custom margins', () => {
    const service = TestBed.inject(SettingsService);
    service.update({ marginTop: 40, hapticsEnabled: false });
    service.reset();
    TestBed.tick();

    expect(service.settings()).toEqual(defaultSettings());
    expect(document.documentElement.style.getPropertyValue('--app-margin-top')).toBe('0px');
  });

  it('sanitises stored garbage instead of trusting it', () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        marginTop: 1000,
        marginBottom: 'not a number',
        soundEnabled: 'yes',
        hapticsEnabled: false,
        notificationVibrate: null,
        defaultLeadMinutes: -5,
      }),
    );

    const loaded = loadSettings();
    expect(loaded.marginTop).toBe(MARGIN_MAX);
    expect(loaded.marginBottom).toBe(0);
    expect(loaded.soundEnabled).toBe(true);
    expect(loaded.hapticsEnabled).toBe(false);
    expect(loaded.notificationVibrate).toBe(true);
    expect(loaded.defaultLeadMinutes).toBe(0);

    expect(sanitizeSettings(null)).toEqual(defaultSettings());
    expect(sanitizeSettings('broken')).toEqual(defaultSettings());
    expect(sanitizeSettings({})).toEqual(defaultSettings());
  });

  it('keeps the map defaults on the offered radius set and trigger pair', () => {
    const service = TestBed.inject(SettingsService);
    service.update({ mapDefaultRadius: 500, mapDefaultTrigger: 'leave' });
    TestBed.tick();
    expect(service.settings().mapDefaultRadius).toBe(500);
    expect(service.settings().mapDefaultTrigger).toBe('leave');
    expect(loadSettings().mapDefaultRadius).toBe(500);
    expect(loadSettings().mapDefaultTrigger).toBe('leave');

    for (const radius of MAP_RADIUS_CHOICES) {
      service.update({ mapDefaultRadius: radius });
      expect(service.settings().mapDefaultRadius).toBe(radius);
    }

    service.update({ mapDefaultRadius: 750 });
    expect(service.settings().mapDefaultRadius).toBe(MAP_RADIUS_DEFAULT);
    expect(sanitizeSettings({ mapDefaultRadius: 'large' }).mapDefaultRadius).toBe(MAP_RADIUS_DEFAULT);
    expect(sanitizeSettings({ mapDefaultRadius: Number.NaN }).mapDefaultRadius).toBe(MAP_RADIUS_DEFAULT);
    expect(sanitizeSettings({ mapDefaultTrigger: 'sometimes' }).mapDefaultTrigger).toBe('arrive');
    expect(sanitizeSettings({ mapDefaultTrigger: 'leave' }).mapDefaultTrigger).toBe('leave');
  });
});
