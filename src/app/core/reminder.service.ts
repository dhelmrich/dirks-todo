import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

import type { Task } from './models';
import { SettingsService } from './settings.service';

export const CHANNEL_REMINDERS = 'task-reminders';
export const CHANNEL_REMINDERS_SILENT = 'task-reminders-silent';

@Injectable({ providedIn: 'root' })
export class ReminderService {
  private readonly settings = inject(SettingsService);
  private initialized = false;

  /**
   * Creates the two Android notification channels once. Safe to call on every
   * start: duplicates and web are swallowed.
   */
  async init(): Promise<void> {
    if (this.initialized || !Capacitor.isNativePlatform()) {
      this.initialized = true;
      return;
    }
    this.initialized = true;
    const current = this.settings.settings();
    try {
      await LocalNotifications.createChannel({
        id: CHANNEL_REMINDERS,
        name: 'Task reminders',
        description: 'Reminders you set on a task',
        importance: 4,
        visibility: 1,
        // No sound name: Android uses the system notification sound.
        vibration: current.notificationVibrate,
      });
    } catch {
      // Channel already exists or is unsupported.
    }
    try {
      await LocalNotifications.createChannel({
        id: CHANNEL_REMINDERS_SILENT,
        name: 'Task reminders (silent)',
        description: 'Reminders without sound or vibration',
        importance: 4,
        visibility: 1,
        // A raw resource that does not exist; Android then keeps the channel
        // silent, which is the documented way to opt out of the default sound.
        sound: 'none',
        vibration: false,
      });
    } catch {
      // Channel already exists or is unsupported.
    }
  }

  /**
   * Chooses the channel that matches the notification settings.
   * The user can still revoke either capability, so this is best effort.
   */
  channelForSettings(): string {
    const current = this.settings.settings();
    return current.notificationSound || current.notificationVibrate ? CHANNEL_REMINDERS : CHANNEL_REMINDERS_SILENT;
  }

  /** Schedules (or re-schedules) the reminder for a task. */
  async sync(task: Task): Promise<void> {
    if (!task.reminderAt || task.done) {
      await this.cancel(task.id);
      return;
    }
    const at = new Date(task.reminderAt);
    if (Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) {
      await this.cancel(task.id);
      return;
    }
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    // `reminderAt` is the authoritative fire time; `reminderLeadMinutes` only
    // records the offset the user chose so the editor can recompute it when the
    // due time changes. Subtracting here would fire twice as early.

    try {
      await this.ensurePermission();
      const id = notificationId(task.id);
      await LocalNotifications.cancel({ notifications: [{ id }] });
      const place = task.place?.name ?? task.reminderLocation;
      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            title: task.title,
            body: place ? `Reminder at ${place}` : 'You asked to be reminded',
            schedule: { at, allowWhileIdle: true },
            smallIcon: 'ic_stat_todo',
            iconColor: '#5fd3a8',
            channelId: this.channelForSettings(),
          },
        ],
      });
    } catch {
      // Notifications are best effort; the in-app reminder stays visible.
    }
  }

  /** Re-syncs every task; safe to call after bulk edits or settings changes. */
  async syncAll(tasks: Task[]): Promise<void> {
    for (const task of tasks) {
      await this.sync(task);
    }
  }

  async cancel(taskId: string): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      return;
    }
    try {
      await LocalNotifications.cancel({ notifications: [{ id: notificationId(taskId) }] });
    } catch {
      // Ignore, nothing was scheduled.
    }
  }

  /**
   * Best-effort permission request. It never throws and never blocks an edit;
   * the permissions screen is where the user is asked explicitly.
   */
  private async ensurePermission(): Promise<void> {
    try {
      const permission = await LocalNotifications.checkPermissions();
      if (permission.display === 'granted') {
        return;
      }
      if (permission.display === 'prompt' || permission.display === 'prompt-with-rationale') {
        await LocalNotifications.requestPermissions();
      }
    } catch {
      // Ignore; scheduling below will simply not deliver.
    }
  }
}

export function notificationId(id: string): number {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) | 0;
  }
  return Math.abs(hash) % 2_000_000_000;
}
