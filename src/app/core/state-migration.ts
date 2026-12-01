import type { Completion, Place, PlaceTrigger, RepeatRule, Task, TaskList } from './models';

/** Current persisted store shape. The storage key stays `dirkstodo.state.v1`. */
export const STORE_STATE_VERSION = 2;

export interface StoreState {
  version: number;
  lists: TaskList[];
  tasks: Task[];
}

export function emptyState(): StoreState {
  return { version: STORE_STATE_VERSION, lists: [], tasks: [] };
}

/**
 * Turns whatever sits in localStorage into a usable store. It tolerates v1
 * blobs (no `version`), missing arrays and half-written tasks, and it keeps
 * `reminderLocation` as-is because only the user can choose a place.
 */
export function migrateState(raw: unknown): StoreState {
  if (!raw || typeof raw !== 'object') {
    return emptyState();
  }
  const source = raw as Record<string, unknown>;
  const lists = Array.isArray(source['lists']) ? source['lists'].map(normalizeList).filter(isDefined) : [];
  const tasks = Array.isArray(source['tasks']) ? source['tasks'].map(normalizeTask).filter(isDefined) : [];
  return { version: STORE_STATE_VERSION, lists, tasks };
}

/** True when raw data looks like a legacy v1 blob without a version field. */
export function isLegacyState(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const source = raw as Record<string, unknown>;
  return typeof source['version'] !== 'number' && Array.isArray(source['tasks']);
}

function isDefined<T>(value: T | undefined): value is T {
  return value !== undefined;
}

function normalizeList(raw: unknown): TaskList | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const source = raw as Record<string, unknown>;
  const id = asString(source['id']);
  if (!id) {
    return undefined;
  }
  return {
    id,
    name: asString(source['name']) ?? 'List',
    emoji: asString(source['emoji']) ?? '📋',
    color: asString(source['color']) ?? '#5fd3a8',
  };
}

function normalizeTask(raw: unknown): Task | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const source = raw as Record<string, unknown>;
  const id = asString(source['id']);
  const listId = asString(source['listId']);
  if (!id || !listId) {
    return undefined;
  }
  const title = asString(source['title']) ?? '';
  return {
    id,
    listId,
    title,
    notes: asString(source['notes']),
    important: source['important'] === true,
    myDay: source['myDay'] === true,
    done: source['done'] === true,
    dueDate: asString(source['dueDate']),
    dueTime: asString(source['dueTime']),
    reminderAt: asString(source['reminderAt']),
    reminderLocation: asString(source['reminderLocation']),
    place: normalizePlace(source['place']),
    reminderLeadMinutes: asNumber(source['reminderLeadMinutes']),
    repeat: normalizeRepeat(source['repeat']),
    createdAt: asString(source['createdAt']) ?? new Date().toISOString(),
    completedAt: asString(source['completedAt']),
    history: Array.isArray(source['history']) ? source['history'].map(normalizeCompletion).filter(isDefined) : [],
  };
}

function normalizeCompletion(raw: unknown): Completion | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const source = raw as Record<string, unknown>;
  const completedAt = asString(source['completedAt']);
  if (!completedAt) {
    return undefined;
  }
  return {
    dueDate: asString(source['dueDate']),
    dueTime: asString(source['dueTime']),
    completedAt,
  };
}

function normalizeRepeat(raw: unknown): RepeatRule | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const source = raw as Record<string, unknown>;
  const interval = asNumber(source['interval']);
  const unit = asString(source['unit']);
  if (!interval || interval < 1 || !isRepeatUnit(unit)) {
    return null;
  }
  const weekdays = Array.isArray(source['weekdays'])
    ? source['weekdays'].filter((day): day is number => typeof day === 'number' && day >= 0 && day <= 6)
    : undefined;
  return weekdays && weekdays.length > 0 ? { interval, unit, weekdays } : { interval, unit };
}

function normalizePlace(raw: unknown): Place | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const source = raw as Record<string, unknown>;
  const name = asString(source['name']);
  const lat = asNumber(source['lat']);
  const lng = asNumber(source['lng']);
  if (!name || lat === undefined || lng === undefined) {
    return undefined;
  }
  const radius = asNumber(source['radiusMeters']);
  return {
    name,
    address: asString(source['address']),
    lat,
    lng,
    radiusMeters: radius && radius > 0 ? Math.min(radius, 5000) : 150,
    trigger: isPlaceTrigger(source['trigger']) ? source['trigger'] : 'arrive',
  };
}

function isRepeatUnit(value: string | undefined): value is RepeatRule['unit'] {
  return value === 'day' || value === 'week' || value === 'month' || value === 'year';
}

function isPlaceTrigger(value: unknown): value is PlaceTrigger {
  return value === 'arrive' || value === 'leave';
}

function asString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? value : undefined;
  }
  return undefined;
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return undefined;
}
