import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AlertController, type AlertButton, type AlertOptions } from '@ionic/angular';

import { BackupService } from '../../core/backup.service';
import { PermissionsService } from '../../core/permissions.service';
import { MARGIN_MAX, SettingsService, defaultSettings } from '../../core/settings.service';

import { SettingsPage, restorePrompt } from './settings.page';

describe('SettingsPage', () => {
  let page: SettingsPage;
  let fixture: ComponentFixture<SettingsPage>;
  let settings: SettingsService;
  let permissions: PermissionsService;
  let backup: BackupService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [SettingsPage],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(SettingsPage);
    page = fixture.componentInstance;
    settings = TestBed.inject(SettingsService);
    permissions = TestBed.inject(PermissionsService);
    backup = TestBed.inject(BackupService);
    backup.supported.set(false);
    backup.folderName.set(null);
    backup.lastExport.set(null);
    backup.busy.set(false);
  });

  it('steps the margins by four and stops at the bounds', () => {
    expect(page.canDecreaseTop()).toBe(false);
    expect(page.canIncreaseTop()).toBe(true);

    page.bump('top', 1);
    expect(settings.settings().marginTop).toBe(4);

    for (let index = 0; index < 20; index += 1) {
      page.bump('top', 1);
    }
    expect(settings.settings().marginTop).toBe(MARGIN_MAX);
    expect(page.canIncreaseTop()).toBe(false);

    for (let index = 0; index < 20; index += 1) {
      page.bump('bottom', -1);
    }
    expect(settings.settings().marginBottom).toBe(0);
    expect(page.canDecreaseBottom()).toBe(false);

    page.resetMargins();
    expect(settings.settings().marginTop).toBe(0);
    expect(settings.settings().marginBottom).toBe(0);
  });

  it('switches the theme live and persists it', () => {
    expect(settings.settings().theme).toBe('dark');
    expect(page.brandLockup()).toBe('assets/brand/lockup.svg');

    page.setTheme('light');
    TestBed.tick();

    expect(settings.settings().theme).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(page.brandLockup()).toBe('assets/brand/lockup-light.svg');

    page.setTheme('dark');
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('persists the reminder defaults and the feedback toggles', () => {
    page.setLead(15);
    page.setToggle('notificationSound', false);
    page.setToggle('hapticsEnabled', false);

    expect(settings.settings().defaultLeadMinutes).toBe(15);
    expect(settings.settings().notificationSound).toBe(false);
    expect(settings.settings().hapticsEnabled).toBe(false);
    expect(settings.settings().soundEnabled).toBe(true);

    page.setLead('nonsense');
    expect(settings.settings().defaultLeadMinutes).toBe(0);
  });

  it('persists the map defaults and refuses an unoffered radius', () => {
    expect(page.mapRadii.map((choice) => choice.label)).toEqual(['100 m', '200 m', '500 m', '1 km']);
    expect(settings.settings().mapDefaultRadius).toBe(200);
    expect(settings.settings().mapDefaultTrigger).toBe('arrive');

    page.setMapRadius(500);
    page.setMapTrigger('leave');
    expect(settings.settings().mapDefaultRadius).toBe(500);
    expect(settings.settings().mapDefaultTrigger).toBe('leave');

    page.setMapRadius(750);
    expect(settings.settings().mapDefaultRadius).toBe(200);
  });

  it('labels every permission state honestly', () => {
    permissions.notifications.set('prompt');
    permissions.exactAlarms.set('granted');
    permissions.backgroundLocation.set('denied');
    permissions.foregroundLocation.set('unsupported');

    const rows = page.accessRows();
    expect(rows.map((row) => row.stateLabel)).toEqual(['Not asked', 'Granted', 'Denied', 'Unavailable']);
    expect(rows.map((row) => row.actionLabel)).toEqual(['Allow', 'Manage', 'Fix', 'Allow']);
    expect(rows.at(-1)?.disabled).toBe(true);

    permissions.notifications.set('unknown');
    permissions.exactAlarms.set('unknown');
    permissions.backgroundLocation.set('unknown');
    permissions.foregroundLocation.set('unknown');
    expect(page.accessRows().map((row) => row.stateLabel)).toEqual(['Unknown', 'Unknown', 'Unknown', 'Unknown']);
  });

  it('requests permissions before falling back to the system settings', async () => {
    const requestNotifications = vi.spyOn(permissions, 'requestNotifications').mockResolvedValue('granted');
    const requestLocation = vi.spyOn(permissions, 'requestForegroundLocation').mockResolvedValue('granted');
    const openAppSettings = vi.spyOn(permissions, 'openAppSettings').mockResolvedValue(undefined);
    const openExactAlarmSettings = vi.spyOn(permissions, 'openExactAlarmSettings').mockResolvedValue(undefined);

    permissions.notifications.set('unknown');
    await page.runAccess('notifications');
    expect(requestNotifications).toHaveBeenCalledTimes(1);

    permissions.notifications.set('denied');
    await page.runAccess('notifications');
    expect(openAppSettings).toHaveBeenCalledTimes(1);

    await page.runAccess('exactAlarms');
    expect(openExactAlarmSettings).toHaveBeenCalledTimes(1);

    await page.runAccess('backgroundLocation');
    expect(openAppSettings).toHaveBeenCalledTimes(2);

    permissions.foregroundLocation.set('prompt');
    await page.runAccess('location');
    expect(requestLocation).toHaveBeenCalledTimes(1);
  });

  it('says the test notification is Android-only on web', async () => {
    await page.sendTestNotification();
    expect(page.testNote()?.text).toBe('Available on the Android app.');
  });

  it('keeps the backup section inert while the platform is unsupported', () => {
    expect(backup.supported()).toBe(false);
    expect(page.lastExportLabel()).toBe('');

    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Available on the Android app.');
    expect(text).not.toContain('Export now');
    expect(text).not.toContain('Choose folder');
  });

  it('chooses a folder before offering the export controls', async () => {
    backup.supported.set(true);
    const chooseFolder = vi.spyOn(backup, 'chooseFolder').mockResolvedValue(true);

    await page.chooseBackupFolder();
    expect(chooseFolder).toHaveBeenCalledTimes(1);
    expect(page.backupNote()).toBeNull();

    chooseFolder.mockResolvedValue(false);
    await page.chooseBackupFolder();
    expect(page.backupNote()?.tone).toBe('muted');
  });

  it('reports a successful export inline', async () => {
    backup.supported.set(true);
    backup.folderName.set('DirksToDo');
    const exportNow = vi
      .spyOn(backup, 'exportNow')
      .mockImplementationOnce(async () => {
        backup.lastExport.set('2026-11-30T09:15:00.000Z');
        return true;
      })
      .mockResolvedValueOnce(false);

    await page.exportBackup();
    expect(exportNow).toHaveBeenCalledTimes(1);
    expect(page.lastExportLabel()).not.toBe('');
    expect(page.backupNote()?.tone).toBe('ok');
    expect(page.backupNote()?.text).toContain('DirksToDo');

    await page.exportBackup();
    expect(page.backupNote()?.tone).toBe('error');
  });

  it('confirms a restore with the summary and the merge promise', async () => {
    backup.supported.set(true);
    backup.folderName.set('DirksToDo');
    vi.spyOn(backup, 'readSummary').mockResolvedValue({
      exportedAt: '2026-11-29T08:00:00.000Z',
      listCount: 4,
      taskCount: 12,
    });

    const alerts = TestBed.inject(AlertController);
    let captured: AlertOptions | undefined;
    vi.spyOn(alerts, 'create').mockImplementation(async (options?: AlertOptions) => {
      captured = options;
      return { present: async () => undefined } as never;
    });

    await page.confirmRestore();
    expect(captured?.header).toBe('Restore from backup?');
    expect(captured?.message).toContain('4 lists · 12 tasks');
    expect(captured?.message).toContain('Existing tasks and lists are kept');

    const confirm = (captured?.buttons ?? []).find(
      (button): button is AlertButton => typeof button !== 'string' && button.text === 'Merge',
    );
    expect(confirm).toBeTruthy();
  });

  it('shows the restore outcome for every kind', async () => {
    backup.supported.set(true);
    backup.folderName.set('DirksToDo');

    const restore = vi
      .spyOn(backup, 'restore')
      .mockResolvedValueOnce({ kind: 'merged', addedLists: 2, addedTasks: 1 })
      .mockResolvedValueOnce({ kind: 'restored', addedLists: 1, addedTasks: 7 })
      .mockResolvedValueOnce({ kind: 'no-backup' })
      .mockResolvedValueOnce({ kind: 'failed' });

    await page.restoreFromBackup();
    expect(page.backupNote()).toEqual({ tone: 'ok', text: 'Merged: 2 lists and 1 task added.' });

    await page.restoreFromBackup();
    expect(page.backupNote()?.text).toBe('Restored the backup into this app.');

    await page.restoreFromBackup();
    expect(page.backupNote()?.text).toBe('No backup file found in that folder yet.');

    await page.restoreFromBackup();
    expect(page.backupNote()?.tone).toBe('error');
    expect(restore).toHaveBeenCalledTimes(4);
  });

  it('writes the restore copy for an empty app and for a missing backup', () => {
    const empty = restorePrompt({ listCount: 3, taskCount: 9, exportedAt: '2026-11-29T08:00:00.000Z' }, true);
    expect(empty.canRestore).toBe(true);
    expect(empty.message).toContain('3 lists · 9 tasks');
    expect(empty.message).toContain('Restore the backup into this empty app?');
    expect(empty.confirmLabel).toBe('Restore');

    const filled = restorePrompt({ listCount: 3, taskCount: 9 }, false);
    expect(filled.message).toContain('Existing tasks and lists are kept.');
    expect(filled.confirmLabel).toBe('Merge');

    const missing = restorePrompt(undefined, false);
    expect(missing.canRestore).toBe(false);
    expect(missing.message).toBe('No backup file found in that folder yet.');
  });

  it('resets only the settings, after confirmation', async () => {
    settings.update({ marginTop: 32, soundEnabled: false });

    const alerts = TestBed.inject(AlertController);
    let captured: AlertOptions | undefined;
    vi.spyOn(alerts, 'create').mockImplementation(async (options?: AlertOptions) => {
      captured = options;
      return { present: async () => undefined } as never;
    });

    await page.confirmResetSettings();
    expect(captured?.header).toBe('Reset settings?');
    expect(settings.settings().marginTop).toBe(32);

    const reset = (captured?.buttons ?? []).find(
      (button): button is AlertButton => typeof button !== 'string' && button.text === 'Reset',
    );
    await reset?.handler?.(undefined);
    TestBed.tick();
    expect(settings.settings()).toEqual(defaultSettings());
  });
});
