import { Injectable, computed, effect, signal } from '@angular/core';

import type { PlaceTrigger } from './models';
import { setNativeTheme } from './native-access';
import { applyTheme, isAppTheme, THEME_STORAGE_VALUE_DEFAULT, type AppTheme } from './theme.util';

export interface AppSettings {
  /** Top safe-area margin in px, 0–48 in steps of 4. */
  marginTop: number;
  /** Bottom safe-area margin in px, 0–48 in steps of 4. */
  marginBottom: number;
  /** Colour theme. Dark is the default. */
  theme: AppTheme;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  /** Notification sound, independent of the in-app interaction sound. */
  notificationSound: boolean;
  notificationVibrate: boolean;
  /** Default reminder lead time in minutes. 0 means "at the time". */
  defaultLeadMinutes: number;
  /** Geofence radius a new place starts with, in metres. One of `MAP_RADIUS_CHOICES`. */
  mapDefaultRadius: number;
  /** Whether a new place fires on arriving or on leaving. */
  mapDefaultTrigger: PlaceTrigger;
}

export const SETTINGS_STORAGE_KEY = 'dirkstodo.settings.v1';

/** Margins are clamped to this range and snapped to this step. */
export const MARGIN_MIN = 0;
export const MARGIN_MAX = 48;
export const MARGIN_STEP = 4;

const DEFAULT_LEAD_CHOICES = [0, 5, 10, 15, 30, 60, 120, 1440];

/** Radii the map picker and the settings page offer, in metres. */
export const MAP_RADIUS_CHOICES = [100, 200, 500, 1000] as const;
export const MAP_RADIUS_DEFAULT = 200;

export function defaultSettings(): AppSettings {
  return {
    marginTop: 0,
    marginBottom: 0,
    theme: THEME_STORAGE_VALUE_DEFAULT,
    soundEnabled: true,
    hapticsEnabled: true,
    notificationSound: true,
    notificationVibrate: true,
    defaultLeadMinutes: 0,
    mapDefaultRadius: MAP_RADIUS_DEFAULT,
    mapDefaultTrigger: 'arrive',
  };
}

/** Snap to the nearest step inside the allowed range. Invalid input becomes 0. */
export function clampMargin(px: number): number {
  if (!Number.isFinite(px)) {
    return MARGIN_MIN;
  }
  const snapped = Math.round(px / MARGIN_STEP) * MARGIN_STEP;
  return Math.min(MARGIN_MAX, Math.max(MARGIN_MIN, snapped));
}

function clampLead(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return 0;
  }
  const rounded = Math.round(numeric);
  return DEFAULT_LEAD_CHOICES.includes(rounded) ? rounded : Math.max(0, rounded);
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asMargin(value: unknown, fallback: number): number {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return fallback;
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return clampMargin(numeric);
}

/** Only the four offered radii survive; anything else falls back to the default. */
function asMapRadius(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return MAP_RADIUS_DEFAULT;
  }
  const rounded = Math.round(numeric);
  return (MAP_RADIUS_CHOICES as readonly number[]).includes(rounded) ? rounded : MAP_RADIUS_DEFAULT;
}

function asMapTrigger(value: unknown): PlaceTrigger {
  return value === 'leave' ? 'leave' : 'arrive';
}

/**
 * Merge whatever was stored over the defaults, dropping unknown or invalid
 * values. A broken or partial blob therefore never breaks the app.
 */
export function sanitizeSettings(raw: unknown): AppSettings {
  const base = defaultSettings();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  const source = raw as Record<string, unknown>;
  return {
    marginTop: asMargin(source['marginTop'], base.marginTop),
    marginBottom: asMargin(source['marginBottom'], base.marginBottom),
    theme: isAppTheme(source['theme']) ? source['theme'] : base.theme,
    soundEnabled: asBoolean(source['soundEnabled'], base.soundEnabled),
    hapticsEnabled: asBoolean(source['hapticsEnabled'], base.hapticsEnabled),
    notificationSound: asBoolean(source['notificationSound'], base.notificationSound),
    notificationVibrate: asBoolean(source['notificationVibrate'], base.notificationVibrate),
    defaultLeadMinutes: clampLead(source['defaultLeadMinutes'] ?? base.defaultLeadMinutes),
    mapDefaultRadius: asMapRadius(source['mapDefaultRadius'] ?? base.mapDefaultRadius),
    mapDefaultTrigger: asMapTrigger(source['mapDefaultTrigger'] ?? base.mapDefaultTrigger),
  };
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return defaultSettings();
    }
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return defaultSettings();
  }
}

/** Writes the CSS custom properties the app shell uses for its margins. */
export function applyMarginVariables(settings: AppSettings): void {
  if (typeof document === 'undefined') {
    return;
  }
  const root = document.documentElement;
  if (!root) {
    return;
  }
  root.style.setProperty('--app-margin-top', `${settings.marginTop}px`);
  root.style.setProperty('--app-margin-bottom', `${settings.marginBottom}px`);
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly state = signal<AppSettings>(loadSettings());
  /** Deduped theme so the native bar call only fires when the theme changes. */
  private readonly theme = computed(() => this.state().theme);

  /** Current settings, read-only from the outside. */
  readonly settings = this.state.asReadonly();

  constructor() {
    effect(() => {
      const current = this.state();
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(current));
      } catch {
        // Storage can be unavailable; in-memory settings still apply.
      }
      applyMarginVariables(current);
    });

    // A computed signal only notifies when the string changes, so nudging a
    // margin does not repeat the DOM write or the native system-bar call.
    effect(() => {
      const theme = this.theme();
      applyTheme(theme);
      setNativeTheme(theme);
    });
  }

  update(patch: Partial<AppSettings>): void {
    this.state.update((current) => sanitizeSettings({ ...current, ...patch }));
  }

  setMargin(side: 'top' | 'bottom', px: number): void {
    const value = clampMargin(px);
    this.update(side === 'top' ? { marginTop: value } : { marginBottom: value });
  }

  reset(): void {
    this.state.set(defaultSettings());
  }
}
