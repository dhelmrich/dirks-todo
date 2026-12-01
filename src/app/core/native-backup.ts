import { registerPlugin } from '@capacitor/core';

/** The SAF folder the user picked, as a display name only. */
export interface BackupFolder {
  folderName: string | null;
}

export interface PickedBackupFolder {
  folderName: string;
}

export interface BackupWriteResult {
  /** UTF-8 bytes written, after truncating the previous file. */
  bytes: number;
}

export interface BackupReadResult {
  contents: string;
}

export interface BackupPlugin {
  pickFolder(): Promise<PickedBackupFolder>;
  writeBackup(options: { contents: string }): Promise<BackupWriteResult>;
  readBackup(): Promise<BackupReadResult>;
  hasFolder(): Promise<BackupFolder>;
  forgetFolder(): Promise<void>;
}

/**
 * Bridge to the app-local Android plugin that keeps one JSON file in a folder
 * the user chose through the Storage Access Framework.
 *
 * Every call rejects on web; BackupService checks
 * `Capacitor.isNativePlatform()` before it touches the plugin.
 */
export const Backup = registerPlugin<BackupPlugin>('Backup');
