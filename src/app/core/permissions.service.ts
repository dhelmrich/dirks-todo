import { Injectable, signal } from '@angular/core';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';

import { NativeAccess, statusOrDefaults } from './native-access';

export type PermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported' | 'unknown';

/**
 * Reads and requests the OS permissions the reminder features need. Every
 * method swallows failures: a permission screen must never throw or block.
 */
@Injectable({ providedIn: 'root' })
export class PermissionsService {
  readonly notifications = signal<PermissionState>('unknown');
  readonly exactAlarms = signal<PermissionState>('unknown');
  readonly backgroundLocation = signal<PermissionState>('unknown');
  readonly foregroundLocation = signal<PermissionState>('unknown');
  readonly busy = signal(false);

  /** Re-read every permission from the OS. Safe to call on startup. */
  async refresh(): Promise<void> {
    await this.run(async () => {
      await this.readNotifications();
      await this.readForegroundLocation();
      const status = await statusOrDefaults();
      this.exactAlarms.set(normalizeGrant(status.exactAlarms));
      this.backgroundLocation.set(normalizeDisplay(status.backgroundLocation));
    });
  }

  /** Requests the notification permission explicitly (a user action). */
  async requestNotifications(): Promise<PermissionState> {
    const result = await this.run(async () => {
      try {
        const status = await LocalNotifications.requestPermissions();
        this.notifications.set(normalizeDisplay(status.display));
      } catch {
        // Leave the previous status in place.
      }
      return this.notifications();
    });
    return result ?? this.notifications();
  }

  /** Requests foreground location, the prerequisite for a geofence ask. */
  async requestForegroundLocation(): Promise<PermissionState> {
    const result = await this.run(async () => {
      try {
        const status = await Geolocation.requestPermissions();
        this.foregroundLocation.set(normalizeDisplay(status.location));
      } catch {
        // Leave the previous status in place.
      }
      return this.foregroundLocation();
    });
    return result ?? this.foregroundLocation();
  }

  async openAppSettings(): Promise<void> {
    try {
      await NativeAccess.openAppSettings();
    } catch {
      // Not available on web or without the native plugin.
    }
  }

  async openExactAlarmSettings(): Promise<void> {
    try {
      await NativeAccess.openExactAlarmSettings();
    } catch {
      // Not available on web or without the native plugin.
    }
  }

  private async readNotifications(): Promise<void> {
    try {
      const status = await LocalNotifications.checkPermissions();
      this.notifications.set(normalizeDisplay(status.display));
    } catch {
      this.notifications.set('unknown');
    }
  }

  private async readForegroundLocation(): Promise<void> {
    try {
      const status = await Geolocation.checkPermissions();
      this.foregroundLocation.set(normalizeDisplay(status.location));
    } catch {
      this.foregroundLocation.set('unknown');
    }
  }

  /** Toggles `busy` around an operation and never propagates a rejection. */
  private async run<T>(operation: () => Promise<T>): Promise<T | undefined> {
    this.busy.set(true);
    try {
      return await operation();
    } catch {
      return undefined;
    } finally {
      this.busy.set(false);
    }
  }
}

function normalizeDisplay(value: string | undefined): PermissionState {
  switch (value) {
    case 'granted':
      return 'granted';
    case 'denied':
      return 'denied';
    case 'prompt':
    case 'prompt-with-rationale':
      return 'prompt';
    case 'unsupported':
      return 'unsupported';
    default:
      return 'unknown';
  }
}

function normalizeGrant(value: string | undefined): PermissionState {
  if (value === 'granted' || value === 'denied' || value === 'unsupported') {
    return value;
  }
  return 'unknown';
}
