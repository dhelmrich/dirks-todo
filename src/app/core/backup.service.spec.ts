import { TestBed } from '@angular/core/testing';

import {
  BACKUP_FORMAT,
  BackupService,
  mergeAdditive,
  parseBackup,
  serializeState,
  type BackupPayload,
} from './backup.service';
import type { Task, TaskList } from './models';
import { STORE_STATE_VERSION, type StoreState } from './state-migration';

const MEDICINE: TaskList = { id: 'list-medicine', name: 'Medicine', emoji: '💊', color: '#5fd3a8' };
const SHOPPING: TaskList = { id: 'list-shopping', name: 'Shopping', emoji: '🛒', color: '#f2b45c' };

function medicineTask(patch: Partial<Task> = {}): Task {
  return {
    id: 'task-medicine',
    listId: MEDICINE.id,
    title: 'Take the evening dose',
    important: false,
    myDay: false,
    done: false,
    dueDate: '2026-12-01',
    dueTime: '20:00',
    reminderAt: '2026-12-01T19:45:00.000Z',
    reminderLeadMinutes: 15,
    repeat: { interval: 2, unit: 'day' },
    place: {
      name: 'Pharmacy',
      address: 'Main street 1',
      lat: 52.5,
      lng: 13.4,
      radiusMeters: 200,
      trigger: 'arrive',
    },
    createdAt: '2026-11-30T08:00:00.000Z',
    history: [
      { dueDate: '2026-11-29', dueTime: '20:00', completedAt: '2026-11-29T20:05:00.000Z' },
      { dueDate: '2026-11-27', dueTime: '20:00', completedAt: '2026-11-27T20:02:00.000Z' },
    ],
    ...patch,
  };
}

function state(): StoreState {
  return { version: STORE_STATE_VERSION, lists: [MEDICINE], tasks: [medicineTask()] };
}

describe('serializeState', () => {
  it('writes the format, version and full task shape', () => {
    const raw = serializeState(state(), '2026-12-01T08:30:00.000Z');
    const payload = JSON.parse(raw) as BackupPayload;

    expect(payload.format).toBe(BACKUP_FORMAT);
    expect(payload.version).toBe(2);
    expect(payload.exportedAt).toBe('2026-12-01T08:30:00.000Z');
    expect(payload.lists).toEqual([MEDICINE]);
    expect(payload.tasks).toHaveLength(1);

    const task = payload.tasks[0];
    expect(task.place).toEqual(medicineTask().place);
    expect(task.reminderLeadMinutes).toBe(15);
    expect(task.history).toHaveLength(2);
    expect(task.history?.[0].completedAt).toBe('2026-11-29T20:05:00.000Z');
  });
});

describe('parseBackup', () => {
  it('round trips the serialized store without losing fields', () => {
    const parsed = parseBackup(serializeState(state(), '2026-12-01T08:30:00.000Z'));

    expect(parsed).toBeDefined();
    expect(parsed!.format).toBe(BACKUP_FORMAT);
    expect(parsed!.lists).toEqual([MEDICINE]);
    expect(parsed!.tasks[0].place).toEqual(medicineTask().place);
    expect(parsed!.tasks[0].reminderLeadMinutes).toBe(15);
    expect(parsed!.tasks[0].history).toHaveLength(2);
  });

  it('rejects broken JSON instead of throwing', () => {
    expect(parseBackup('{ not json')).toBeUndefined();
    expect(parseBackup('null')).toBeUndefined();
    expect(parseBackup('')).toBeUndefined();
  });

  it('rejects a foreign format', () => {
    const raw = JSON.stringify({
      format: 'someone-else.v1',
      exportedAt: '2026-12-01T08:30:00.000Z',
      version: 2,
      lists: [],
      tasks: [],
    });
    expect(parseBackup(raw)).toBeUndefined();
  });

  it('rejects missing or non-array lists and tasks', () => {
    const base = {
      format: BACKUP_FORMAT,
      exportedAt: '2026-12-01T08:30:00.000Z',
      version: 2,
    };
    expect(parseBackup(JSON.stringify(base))).toBeUndefined();
    expect(parseBackup(JSON.stringify({ ...base, lists: [], tasks: 'nope' }))).toBeUndefined();
    expect(parseBackup(JSON.stringify({ ...base, lists: {}, tasks: [] }))).toBeUndefined();
  });

  it('rejects a missing timestamp or a version newer than this app', () => {
    const base = {
      format: BACKUP_FORMAT,
      exportedAt: '2026-12-01T08:30:00.000Z',
      version: 2,
      lists: [],
      tasks: [],
    };
    expect(parseBackup(JSON.stringify({ ...base, exportedAt: undefined }))).toBeUndefined();
    expect(parseBackup(JSON.stringify({ ...base, exportedAt: '' }))).toBeUndefined();
    expect(parseBackup(JSON.stringify({ ...base, version: 3 }))).toBeUndefined();
  });

  it('drops unusable entries instead of restoring half a file', () => {
    const raw = JSON.stringify({
      format: BACKUP_FORMAT,
      exportedAt: '2026-12-01T08:30:00.000Z',
      version: 2,
      lists: [null, MEDICINE, { name: 'No id' }],
      tasks: [{ id: 'no-list', title: 'Orphan' }, medicineTask()],
    });

    const parsed = parseBackup(raw);
    expect(parsed!.lists).toEqual([MEDICINE]);
    expect(parsed!.tasks).toHaveLength(1);
    expect(parsed!.tasks[0].id).toBe('task-medicine');
  });
});

describe('mergeAdditive', () => {
  it('adds only new ids and lets the current store win', () => {
    const current = state();
    const renamed = { ...MEDICINE, name: 'Renamed elsewhere' };
    const incoming = {
      lists: [renamed, SHOPPING],
      tasks: [medicineTask({ title: 'Changed elsewhere' }), medicineTask({ id: 'task-new' })],
    };

    const merged = mergeAdditive(current, incoming);

    expect(merged.addedLists).toBe(1);
    expect(merged.addedTasks).toBe(1);
    expect(merged.lists.map((list) => list.id)).toEqual([MEDICINE.id, SHOPPING.id]);
    expect(merged.tasks.map((task) => task.id)).toEqual([medicineTask().id, 'task-new']);
    // No field overwrites: the local name and title stay.
    expect(merged.lists[0].name).toBe('Medicine');
    expect(merged.tasks[0].title).toBe('Take the evening dose');
  });

  it('never removes local lists or tasks', () => {
    const current = state();
    const merged = mergeAdditive(current, { lists: [], tasks: [] });

    expect(merged.lists).toEqual(current.lists);
    expect(merged.tasks).toEqual(current.tasks);
    expect(merged.addedLists).toBe(0);
    expect(merged.addedTasks).toBe(0);
  });

  it('counts duplicate ids inside the incoming file once', () => {
    const merged = mergeAdditive(
      { lists: [], tasks: [] },
      { lists: [SHOPPING, SHOPPING], tasks: [medicineTask(), medicineTask()] },
    );

    expect(merged.addedLists).toBe(1);
    expect(merged.addedTasks).toBe(1);
    expect(merged.lists).toHaveLength(1);
    expect(merged.tasks).toHaveLength(1);
  });
});

describe('BackupService on web', () => {
  let service: BackupService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(BackupService);
  });

  it('reports unsupported and resolves without throwing', async () => {
    await service.init();

    expect(service.supported()).toBe(false);
    expect(service.folderName()).toBeNull();
    expect(await service.chooseFolder()).toBe(false);
    expect(await service.exportNow()).toBe(false);
    expect(await service.autoExportIfDue()).toBe(false);
    expect(await service.readSummary()).toBeUndefined();
    expect(await service.restore()).toEqual({ kind: 'unsupported' });
    expect(service.busy()).toBe(false);
  });

  it('keeps the last export timestamp from localStorage', async () => {
    localStorage.setItem(
      BACKUP_FORMAT,
      JSON.stringify({ folderName: 'Documents', lastExport: '2026-12-01T08:30:00.000Z' }),
    );

    await service.init();

    expect(service.folderName()).toBeNull();
    expect(service.lastExport()).toBe('2026-12-01T08:30:00.000Z');
  });
});
