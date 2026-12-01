import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  AlertController,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSelect,
  IonSelectOption,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alarmOutline,
  arrowBack,
  cloudDownloadOutline,
  downloadOutline,
  folderOpenOutline,
  locateOutline,
  navigateOutline,
  notificationsOutline,
  playOutline,
  refreshOutline,
  trashOutline,
  volumeHighOutline,
} from 'ionicons/icons';

import { BackupService } from '../../core/backup.service';
import { formatDateTime } from '../../core/date.util';
import { FeedbackService } from '../../core/feedback.service';
import type { PlaceTrigger } from '../../core/models';
import { PermissionsService, type PermissionState } from '../../core/permissions.service';
import { ReminderService } from '../../core/reminder.service';
import {
  MAP_RADIUS_CHOICES,
  MARGIN_MAX,
  MARGIN_MIN,
  MARGIN_STEP,
  SettingsService,
  type AppSettings,
} from '../../core/settings.service';
import { TaskStore } from '../../core/task-store.service';
import type { AppTheme } from '../../core/theme.util';

type Side = 'top' | 'bottom';
type ToggleField = 'soundEnabled' | 'hapticsEnabled' | 'notificationSound' | 'notificationVibrate';
type AccessId = 'notifications' | 'exactAlarms' | 'backgroundLocation' | 'location';
type TestNote = { tone: 'ok' | 'error' | 'muted'; text: string };

/** One row of the Access section, resolved from the live permission signals. */
interface AccessRow {
  id: AccessId;
  label: string;
  hint: string;
  icon: string;
  state: PermissionState;
  stateLabel: string;
  actionLabel: string;
  disabled: boolean;
}

/** `100 m`, `200 m`, `500 m`, `1 km` for the map default pills. */
function radiusLabel(meters: number): string {
  return meters >= 1000 ? `${meters / 1000} km` : `${meters} m`;
}

function plural(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? '' : 's'}`;
}

/** Summary shape the backup service reports; kept structural so the page does not depend on its file. */
export interface BackupSummaryLike {
  exportedAt?: string;
  listCount?: number;
  taskCount?: number;
}

/**
 * The restore confirmation copy. An empty app gets the honest "restore" verb;
 * otherwise the action is a merge that never removes anything.
 */
export function restorePrompt(
  summary: BackupSummaryLike | undefined,
  empty: boolean,
): { canRestore: boolean; header: string; message: string; confirmLabel: string } {
  if (!summary) {
    return {
      canRestore: false,
      header: 'Restore from backup?',
      message: 'No backup file found in that folder yet.',
      confirmLabel: 'OK',
    };
  }

  const parts: string[] = [];
  if (typeof summary.listCount === 'number' && typeof summary.taskCount === 'number') {
    parts.push(`${plural(summary.listCount, 'list')} · ${plural(summary.taskCount, 'task')}`);
  }
  if (summary.exportedAt) {
    parts.push(`exported ${formatStamp(summary.exportedAt)}`);
  }

  const question = empty
    ? 'Restore the backup into this empty app?'
    : 'This adds anything missing from the backup. Existing tasks and lists are kept.';

  return {
    canRestore: true,
    header: 'Restore from backup?',
    message: parts.length ? `${parts.join(' · ')}\n\n${question}` : question,
    confirmLabel: empty ? 'Restore' : 'Merge',
  };
}

/**
 * Short, human date for an export timestamp. A value that is not a date is
 * shown verbatim, so both an ISO stamp and a preformatted label work.
 */
function formatStamp(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return formatDateTime(date.toISOString());
}

/** A short, stable id so repeated test notifications replace each other. */
const TEST_NOTIFICATION_ID = 1_000_001;

const LEAD_CHOICES: readonly { value: number; label: string }[] = [
  { value: 0, label: 'At the due time (0)' },
  { value: 5, label: '5 minutes before' },
  { value: 10, label: '10 minutes before' },
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '60 minutes before' },
];

function stateLabel(state: PermissionState): string {
  switch (state) {
    case 'granted':
      return 'Granted';
    case 'denied':
      return 'Denied';
    case 'prompt':
      return 'Not asked';
    case 'unsupported':
      return 'Unavailable';
    default:
      return 'Unknown';
  }
}

/**
 * `Manage` when the capability is already granted (the button then opens the
 * system screen), the request verb otherwise, and `Fix` once the user has said
 * no and only the system settings can still change it.
 */
function actionLabel(state: PermissionState, requestVerb: 'Allow' | 'Fix'): string {
  if (state === 'granted') {
    return 'Manage';
  }
  if (state === 'denied') {
    return 'Fix';
  }
  return requestVerb;
}

/**
 * Settings surface: display margins, the OS permissions the reminder features
 * depend on, reminder defaults, the map defaults, the local backup folder,
 * interaction feedback and the about block. Every control is local to this
 * device; nothing here syncs.
 */
@Component({
  selector: 'app-settings',
  templateUrl: 'settings.page.html',
  styleUrls: ['settings.page.scss'],
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonContent,
    IonIcon,
    IonSelect,
    IonSelectOption,
    IonToggle,
  ],
})
export class SettingsPage {
  private readonly settingsService = inject(SettingsService);
  private readonly permissions = inject(PermissionsService);
  private readonly reminders = inject(ReminderService);
  private readonly feedback = inject(FeedbackService);
  private readonly alerts = inject(AlertController);
  private readonly store = inject(TaskStore);

  /** Public so the template can read the signals without local mirrors. */
  readonly backup = inject(BackupService);

  readonly appVersion = '0.0.1';
  readonly brandLockup = computed(() =>
    this.settings().theme === 'light' ? 'assets/brand/lockup-light.svg' : 'assets/brand/lockup.svg',
  );
  readonly marginMin = MARGIN_MIN;
  readonly marginMax = MARGIN_MAX;
  readonly marginStep = MARGIN_STEP;
  readonly leadChoices = LEAD_CHOICES;
  readonly mapRadii = MAP_RADIUS_CHOICES.map((meters) => ({ meters, label: radiusLabel(meters) }));

  readonly settings = this.settingsService.settings;
  readonly busy = this.permissions.busy;
  readonly testNote = signal<TestNote | null>(null);
  readonly backupNote = signal<TestNote | null>(null);
  readonly lastExportLabel = computed(() => formatStamp(this.backup.lastExport()));
  /** A restore may replace everything only when there is nothing to lose yet. */
  readonly storeEmpty = computed(() => this.store.lists().length === 0 && this.store.tasks().length === 0);

  readonly canDecreaseTop = computed(() => this.settings().marginTop > MARGIN_MIN);
  readonly canIncreaseTop = computed(() => this.settings().marginTop < MARGIN_MAX);
  readonly canDecreaseBottom = computed(() => this.settings().marginBottom > MARGIN_MIN);
  readonly canIncreaseBottom = computed(() => this.settings().marginBottom < MARGIN_MAX);

  readonly accessRows = computed<AccessRow[]>(() => {
    const notifications = this.permissions.notifications();
    const exactAlarms = this.permissions.exactAlarms();
    const backgroundLocation = this.permissions.backgroundLocation();
    const location = this.permissions.foregroundLocation();

    return [
      {
        id: 'notifications',
        label: 'Notifications',
        hint: 'Reminders arrive as system notifications, also when the app is closed.',
        icon: 'notifications-outline',
        state: notifications,
        stateLabel: stateLabel(notifications),
        actionLabel: actionLabel(notifications, 'Allow'),
        disabled: notifications === 'unsupported',
      },
      {
        id: 'exactAlarms',
        label: 'Exact alarms',
        hint: 'Exact alarms are a permission the user can revoke; reminders are best effort.',
        icon: 'alarm-outline',
        state: exactAlarms,
        stateLabel: stateLabel(exactAlarms),
        actionLabel: actionLabel(exactAlarms, 'Fix'),
        disabled: exactAlarms === 'unsupported',
      },
      {
        id: 'backgroundLocation',
        label: 'Background location',
        hint: 'Place reminders need background location. Android can delay a geofence by a few minutes.',
        icon: 'navigate-outline',
        state: backgroundLocation,
        stateLabel: stateLabel(backgroundLocation),
        actionLabel: actionLabel(backgroundLocation, 'Fix'),
        disabled: backgroundLocation === 'unsupported',
      },
      {
        id: 'location',
        label: 'Location (foreground)',
        hint: 'Android asks for this first; the background step only appears after it.',
        icon: 'locate-outline',
        state: location,
        stateLabel: stateLabel(location),
        actionLabel: actionLabel(location, 'Allow'),
        disabled: location === 'unsupported',
      },
    ];
  });

  constructor() {
    addIcons({
      alarmOutline,
      arrowBack,
      cloudDownloadOutline,
      downloadOutline,
      folderOpenOutline,
      locateOutline,
      navigateOutline,
      notificationsOutline,
      playOutline,
      refreshOutline,
      trashOutline,
      volumeHighOutline,
    });
  }

  /** Re-read every permission each time the page comes back into view. */
  ionViewWillEnter(): void {
    void this.recheck();
    void this.initBackup();
  }

  async recheck(): Promise<void> {
    await this.permissions.refresh();
  }

  /** Loads the stored folder and the last export, if the platform supports it. */
  async initBackup(): Promise<void> {
    await this.backup.init();
  }

  /** Moves a margin by one step; `setMargin` clamps and snaps again. */
  bump(side: Side, direction: 1 | -1): void {
    const current = side === 'top' ? this.settings().marginTop : this.settings().marginBottom;
    this.settingsService.setMargin(side, current + direction * MARGIN_STEP);
  }

  resetMargins(): void {
    this.settingsService.setMargin('top', MARGIN_MIN);
    this.settingsService.setMargin('bottom', MARGIN_MIN);
  }

  setToggle(field: ToggleField, value: boolean): void {
    const patch: Partial<AppSettings> = {};
    patch[field] = value;
    this.settingsService.update(patch);
  }

  /** Switching is immediate: the service's effect rewrites the document. */
  setTheme(theme: AppTheme): void {
    this.settingsService.update({ theme });
  }

  setLead(value: unknown): void {
    const minutes = Number(value);
    this.settingsService.update({ defaultLeadMinutes: Number.isFinite(minutes) ? minutes : 0 });
  }

  setMapRadius(meters: number): void {
    this.settingsService.update({ mapDefaultRadius: meters });
  }

  setMapTrigger(trigger: PlaceTrigger): void {
    this.settingsService.update({ mapDefaultTrigger: trigger });
  }

  // ---- backup -------------------------------------------------------------

  async chooseBackupFolder(): Promise<void> {
    if (this.backup.busy()) {
      return;
    }
    this.backupNote.set(null);
    const chosen = await this.backup.chooseFolder();
    if (!chosen) {
      this.backupNote.set({ tone: 'muted', text: 'No folder chosen yet. A folder is needed before exporting.' });
    }
  }

  async exportBackup(): Promise<void> {
    if (this.backup.busy()) {
      return;
    }
    this.backupNote.set(null);
    const exported = await this.backup.exportNow();
    if (!exported) {
      this.backupNote.set({ tone: 'error', text: 'Could not write the backup file in that folder.' });
      return;
    }
    const when = this.lastExportLabel();
    const folder = this.backup.folderName();
    const where = folder ? ` to ${folder}` : '';
    this.backupNote.set({
      tone: 'ok',
      text: when ? `Exported${where}. Last export: ${when}.` : `Exported${where}.`,
    });
  }

  /**
   * Confirms in an Ionic alert: the summary first, then the honest promise —
   * a restore on an empty app, a merge that never deletes anything otherwise.
   */
  async confirmRestore(): Promise<void> {
    if (this.backup.busy()) {
      return;
    }
    this.backupNote.set(null);
    const summary = await this.backup.readSummary();
    const prompt = restorePrompt(summary, this.storeEmpty());
    if (!prompt.canRestore) {
      this.backupNote.set({ tone: 'muted', text: prompt.message });
      return;
    }

    const alert = await this.alerts.create({
      header: prompt.header,
      message: prompt.message,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: prompt.confirmLabel,
          role: 'confirm',
          handler: () => this.restoreFromBackup(),
        },
      ],
    });
    await alert.present();
  }

  async restoreFromBackup(): Promise<void> {
    const result = await this.backup.restore();
    switch (result.kind) {
      case 'restored':
        this.backupNote.set({ tone: 'ok', text: 'Restored the backup into this app.' });
        return;
      case 'merged':
        this.backupNote.set({
          tone: 'ok',
          text: `Merged: ${plural(result.addedLists ?? 0, 'list')} and ${plural(result.addedTasks ?? 0, 'task')} added.`,
        });
        return;
      case 'no-backup':
        this.backupNote.set({ tone: 'muted', text: 'No backup file found in that folder yet.' });
        return;
      case 'unsupported':
        this.backupNote.set({ tone: 'muted', text: 'Available on the Android app.' });
        return;
      default:
        this.backupNote.set({ tone: 'error', text: 'Could not read the backup file. Nothing was changed.' });
    }
  }

  /** Routes a permission row to the request or the matching system screen. */
  async runAccess(id: AccessId): Promise<void> {
    switch (id) {
      case 'notifications': {
        const state = this.permissions.notifications();
        if (state === 'prompt' || state === 'unknown') {
          await this.permissions.requestNotifications();
        } else {
          await this.permissions.openAppSettings();
        }
        return;
      }
      case 'exactAlarms': {
        await this.permissions.openExactAlarmSettings();
        return;
      }
      case 'backgroundLocation': {
        await this.permissions.openAppSettings();
        return;
      }
      case 'location': {
        const state = this.permissions.foregroundLocation();
        if (state === 'granted' || state === 'denied') {
          await this.permissions.openAppSettings();
        } else {
          await this.permissions.requestForegroundLocation();
        }
        return;
      }
    }
  }

  /**
   * A five-second self-test: the fastest way to prove the notification channel,
   * the icon and the sound settings actually work on this phone.
   */
  async sendTestNotification(): Promise<void> {
    this.testNote.set(null);
    if (!Capacitor.isNativePlatform()) {
      this.testNote.set({ tone: 'error', text: 'Available on the Android app.' });
      return;
    }

    const state = await this.permissions.requestNotifications();
    if (state !== 'granted') {
      this.testNote.set({
        tone: 'error',
        text: 'Notifications are blocked. Allow them above, then send the test again.',
      });
      return;
    }

    try {
      await LocalNotifications.cancel({ notifications: [{ id: TEST_NOTIFICATION_ID }] });
      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_NOTIFICATION_ID,
            title: 'Dirks ToDo',
            body: 'Test reminder — your reminders are working.',
            schedule: { at: new Date(Date.now() + 5_000), allowWhileIdle: true },
            channelId: this.reminders.channelForSettings(),
            smallIcon: 'ic_stat_todo',
            iconColor: '#5fd3a8',
          },
        ],
      });
      this.testNote.set({ tone: 'ok', text: 'Test reminder scheduled. It arrives in five seconds.' });
    } catch {
      this.testNote.set({ tone: 'error', text: 'Could not schedule the test reminder on this device.' });
    }
  }

  async previewFeedback(): Promise<void> {
    await this.feedback.preview();
  }

  /** Confirmation uses Ionic's alert, so it inherits the dark theme. */
  async confirmResetSettings(): Promise<void> {
    const alert = await this.alerts.create({
      header: 'Reset settings?',
      message:
        'Margins, sound, haptics, the reminder and map defaults return to their defaults. Your tasks and lists are kept.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Reset',
          role: 'destructive',
          handler: () => {
            this.settingsService.reset();
            this.testNote.set(null);
            this.backupNote.set(null);
          },
        },
      ],
    });
    await alert.present();
  }
}
