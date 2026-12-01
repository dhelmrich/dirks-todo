import { Injectable, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';

import type { Task, TaskList } from './models';
import { Backup } from './native-backup';
import { STORE_STATE_VERSION, migrateState, type StoreState } from './state-migration';
import { TaskStore, mergeAdditive } from './task-store.service';

// The merge lives next to the store that uses it; keep it importable here too.
export { mergeAdditive };

/** Single overwriting file inside the folder the user picked. */
export const BACKUP_FILE_NAME = 'dirks-todo-data.json';

/** Marker inside the file, and the key for the folder choice in localStorage. */
export const BACKUP_FORMAT = 'dirkstodo.backup.v1';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface BackupPayload {
  format: string;
  exportedAt: string;
  version: number;
  lists: TaskList[];
  tasks: Task[];
}

export interface BackupSummary {
  exportedAt?: string;
  listCount?: number;
  taskCount?: number;
}

export interface RestoreResult {
  kind: 'restored' | 'merged' | 'no-backup' | 'unsupported' | 'failed';
  addedLists?: number;
  addedTasks?: number;
}

interface PersistedBackup {
  folderName: string | null;
  lastExport: string | null;
}

/**
 * Serializes the store into the on-disk payload. Tasks are written as they
 * are, so `history`, `place` and `reminderLeadMinutes` survive a round trip.
 */
export function serializeState(state: StoreState, exportedAt: string = new Date().toISOString()): string {
  const payload: BackupPayload = {
    format: BACKUP_FORMAT,
    exportedAt,
    version: STORE_STATE_VERSION,
    lists: state.lists,
    tasks: state.tasks,
  };
  return JSON.stringify(payload);
}

/**
 * Reads a backup file back into normalized lists and tasks. Anything that is
 * not recognizably our format, version and arrays is rejected as a whole
 * instead of restoring half a file.
 */
export function parseBackup(raw: string): BackupPayload | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!parsed || typeof parsed !== 'object') {
    return undefined;
  }
  const source = parsed as Record<string, unknown>;
  if (source['format'] !== BACKUP_FORMAT) {
    return undefined;
  }
  const exportedAt = source['exportedAt'];
  if (typeof exportedAt !== 'string' || !exportedAt.trim()) {
    return undefined;
  }
  const version = source['version'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1 || version > STORE_STATE_VERSION) {
    return undefined;
  }
  if (!Array.isArray(source['lists']) || !Array.isArray(source['tasks'])) {
    return undefined;
  }
  const state = migrateState(source);
  return {
    format: BACKUP_FORMAT,
    exportedAt,
    version,
    lists: state.lists,
    tasks: state.tasks,
  };
}

/** Reads the folder choice and export timestamp kept in localStorage. */
function readPersisted(): PersistedBackup {
  try {
    const raw = localStorage.getItem(BACKUP_FORMAT);
    if (!raw) {
      return { folderName: null, lastExport: null };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { folderName: null, lastExport: null };
    }
    const source = parsed as Record<string, unknown>;
    return {
      folderName: typeof source['folderName'] === 'string' ? source['folderName'] : null,
      lastExport: typeof source['lastExport'] === 'string' ? source['lastExport'] : null,
    };
  } catch {
    return { folderName: null, lastExport: null };
  }
}

function writePersisted(value: PersistedBackup): void {
  try {
    localStorage.setItem(BACKUP_FORMAT, JSON.stringify(value));
  } catch {
    // Storage can be unavailable; the signals still carry the session state.
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return typeof error === 'string' ? error : '';
}

function isMissingPlugin(error: unknown): boolean {
  return /not implemented/i.test(errorMessage(error));
}

function isNoBackup(error: unknown): boolean {
  return /no backup/i.test(errorMessage(error));
}

/** Separates a foreign format or a newer version from genuinely broken JSON. */
function classifyUnparseable(raw: string): 'unsupported' | 'failed' {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const source = parsed as Record<string, unknown>;
      const format = source['format'];
      if (typeof format === 'string' && format !== BACKUP_FORMAT) {
        return 'unsupported';
      }
      const version = source['version'];
      if (format === BACKUP_FORMAT && typeof version === 'number' && version > STORE_STATE_VERSION) {
        return 'unsupported';
      }
    }
  } catch {
    // Broken JSON is a failure, not a format mismatch.
  }
  return 'failed';
}

/**
 * Keeps the app data in one overwriting JSON file in a user-chosen Android
 * folder. This is a durable copy, not a backup history: the same file is
 * replaced, and restores never delete anything.
 */
@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly store = inject(TaskStore);

  /** Display name of the chosen SAF folder, `null` when none is chosen. */
  readonly folderName = signal<string | null>(null);
  /** ISO timestamp of the last successful export. */
  readonly lastExport = signal<string | null>(null);
  readonly busy = signal(false);
  /** Native Storage Access Framework available; always false on web. */
  readonly supported = signal(Capacitor.isNativePlatform());

  private initialized = false;

  /** Restores the persisted folder and timestamp and probes the native side. */
  async init(): Promise<void> {
    const native = Capacitor.isNativePlatform();
    this.supported.set(native);
    const persisted = readPersisted();
    this.lastExport.set(persisted.lastExport);
    if (!native) {
      this.folderName.set(null);
      this.initialized = true;
      return;
    }
    try {
      const info = await Backup.hasFolder();
      const name = typeof info?.folderName === 'string' && info.folderName.trim() ? info.folderName.trim() : null;
      this.folderName.set(name);
      this.persist({ folderName: name });
    } catch (error) {
      if (isMissingPlugin(error)) {
        this.supported.set(false);
        this.folderName.set(null);
      } else {
        // The provider may be temporarily unavailable; the cached name still
        // describes the folder the user picked.
        this.folderName.set(persisted.folderName);
      }
    }
    this.initialized = true;
  }

  /** Opens the SAF folder picker and keeps read and write permission. */
  async chooseFolder(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      this.supported.set(false);
      return false;
    }
    if (this.busy()) {
      return false;
    }
    this.busy.set(true);
    try {
      const result = await Backup.pickFolder();
      const name = typeof result?.folderName === 'string' && result.folderName.trim() ? result.folderName.trim() : null;
      if (!name) {
        return false;
      }
      this.supported.set(true);
      this.folderName.set(name);
      this.persist({ folderName: name });
      this.initialized = true;
      return true;
    } catch {
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  /** Rewrites the whole `<folder>/dirks-todo-data.json` file. */
  async exportNow(): Promise<boolean> {
    if (!this.supported() || !this.folderName() || this.busy()) {
      return false;
    }
    this.busy.set(true);
    try {
      const contents = serializeState({
        version: STORE_STATE_VERSION,
        lists: this.store.lists(),
        tasks: this.store.tasks(),
      });
      await Backup.writeBackup({ contents });
      const exportedAt = new Date().toISOString();
      this.lastExport.set(exportedAt);
      this.persist({ lastExport: exportedAt });
      return true;
    } catch {
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  /** Exports at most once per 24 hours, and never throws. */
  async autoExportIfDue(): Promise<boolean> {
    try {
      if (!this.initialized) {
        await this.init();
      }
      if (!this.supported() || !this.folderName()) {
        return false;
      }
      const last = this.lastExport();
      if (last) {
        const then = Date.parse(last);
        if (Number.isFinite(then) && Date.now() - then < DAY_MS) {
          return false;
        }
      }
      return await this.exportNow();
    } catch {
      return false;
    }
  }

  /** Metadata of the file on disk without touching the store. */
  async readSummary(): Promise<BackupSummary | undefined> {
    if (!this.supported() || !this.folderName()) {
      return undefined;
    }
    try {
      const { contents } = await Backup.readBackup();
      const payload = parseBackup(contents);
      if (!payload) {
        return undefined;
      }
      return {
        exportedAt: payload.exportedAt,
        listCount: payload.lists.length,
        taskCount: payload.tasks.length,
      };
    } catch {
      return undefined;
    }
  }

  /**
   * A completely empty store is replaced with the file. Anything else is
   * merged additively, so restoring can never remove local work.
   */
  async restore(): Promise<RestoreResult> {
    if (!this.supported()) {
      return { kind: 'unsupported' };
    }
    if (!this.folderName()) {
      return { kind: 'no-backup' };
    }
    if (this.busy()) {
      return { kind: 'failed' };
    }
    this.busy.set(true);
    try {
      let raw: string;
      try {
        raw = (await Backup.readBackup()).contents;
      } catch (error) {
        return { kind: isNoBackup(error) ? 'no-backup' : 'failed' };
      }
      const payload = parseBackup(raw);
      if (!payload) {
        return { kind: classifyUnparseable(raw) };
      }
      const hasLocalData = this.store.lists().length > 0 || this.store.tasks().length > 0;
      if (!hasLocalData) {
        this.store.replaceState({ version: STORE_STATE_VERSION, lists: payload.lists, tasks: payload.tasks });
        return { kind: 'restored' };
      }
      const merged = this.store.mergeState(payload.lists, payload.tasks);
      return { kind: 'merged', addedLists: merged.addedLists, addedTasks: merged.addedTasks };
    } catch {
      return { kind: 'failed' };
    } finally {
      this.busy.set(false);
    }
  }

  private persist(patch: Partial<PersistedBackup>): void {
    const current = readPersisted();
    writePersisted({
      folderName: patch.folderName !== undefined ? patch.folderName : current.folderName,
      lastExport: patch.lastExport !== undefined ? patch.lastExport : current.lastExport,
    });
  }
}
