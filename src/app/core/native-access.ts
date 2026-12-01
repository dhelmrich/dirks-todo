import { Capacitor, registerPlugin } from '@capacitor/core';

import type { AppTheme } from './theme.util';

/** How far the OS lets us go with each capability. */
export interface NativeAccessStatus {
  /** `LocalNotifications` display permission, or a raw OS string on web. */
  notifications: string;
  exactAlarms: 'granted' | 'denied' | 'unknown';
  backgroundLocation: 'granted' | 'denied' | 'prompt' | 'unknown';
}

export interface NativeAccessPlugin {
  status(): Promise<NativeAccessStatus>;
  openAppSettings(): Promise<void>;
  openExactAlarmSettings(): Promise<void>;
  /**
   * Flips the status/navigation bar icon appearance. The OS bars keep their
   * colour; only the icons switch between light and dark.
   */
  setTheme(options: { theme: AppTheme }): Promise<void>;
}

/**
 * Bridge for the capabilities Capacitor does not expose: exact-alarm and
 * background-location permission state, plus the two settings screens.
 * The Android implementation is added in the native project; on web every call
 * rejects, and `statusOrDefaults()` turns that into `unknown` values.
 */
export const NativeAccess = registerPlugin<NativeAccessPlugin>('NativeAccess');

export function unknownStatus(): NativeAccessStatus {
  return { notifications: 'unknown', exactAlarms: 'unknown', backgroundLocation: 'unknown' };
}

/** Never throws: a missing or failing native plugin yields `unknown` values. */
export async function statusOrDefaults(): Promise<NativeAccessStatus> {
  try {
    const status = await NativeAccess.status();
    return {
      notifications: typeof status?.notifications === 'string' ? status.notifications : 'unknown',
      exactAlarms: status?.exactAlarms ?? 'unknown',
      backgroundLocation: status?.backgroundLocation ?? 'unknown',
    };
  } catch {
    return unknownStatus();
  }
}

/**
 * Fire-and-forget system-bar appearance. Web and a missing plugin are silent
 * no-ops: the theme must apply even when no native side is present.
 */
export function setNativeTheme(theme: AppTheme): void {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  void NativeAccess.setTheme({ theme }).catch(() => undefined);
}
