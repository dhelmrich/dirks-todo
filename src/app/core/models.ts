export type RepeatUnit = 'day' | 'week' | 'month' | 'year';

/**
 * A repeat rule that is deliberately independent of the calendar weekday
 * unless the user picks explicit weekdays (weekly rules only).
 */
export interface RepeatRule {
  /** Every n units. Must be >= 1. */
  interval: number;
  unit: RepeatUnit;
  /** Only for weekly rules: weekday numbers, 0 = Sunday ... 6 = Saturday. */
  weekdays?: number[];
}

export type PlaceTrigger = 'arrive' | 'leave';

/**
 * A geofenced place reminder. The native side registers one fence per place;
 * `trigger` decides whether entering or leaving fires the notification.
 */
export interface Place {
  name: string;
  address?: string;
  lat: number;
  lng: number;
  /** Geofence radius in metres, clamped natively to a sane range. */
  radiusMeters: number;
  trigger: PlaceTrigger;
}

export interface Completion {
  dueDate?: string;
  dueTime?: string;
  completedAt: string;
}

export interface Task {
  id: string;
  listId: string;
  title: string;
  notes?: string;
  important: boolean;
  myDay: boolean;
  done: boolean;
  /** Local calendar date, YYYY-MM-DD. */
  dueDate?: string;
  /** Local time, HH:mm (24h). Only meaningful together with dueDate. */
  dueTime?: string;
  /** ISO timestamp for a time based reminder. */
  reminderAt?: string;
  /** Free text kept for legacy tasks; use `place` for geofenced reminders. */
  reminderLocation?: string;
  /** Geofenced place reminder. Independent of `repeat`. */
  place?: Place;
  /** Lead time before `reminderAt` for the notification, in minutes. */
  reminderLeadMinutes?: number;
  repeat?: RepeatRule | null;
  createdAt: string;
  completedAt?: string;
  /** Past occurrences of a repeating task. */
  history?: Completion[];
}

export interface TaskList {
  id: string;
  name: string;
  emoji: string;
  /** CSS colour used as the list accent. */
  color: string;
}

/** Smart lists that stay reachable as filters. Planned is a tab, not a list. */
export type SmartListId = 'myday' | 'important' | 'all';

export interface SmartList {
  id: SmartListId;
  name: string;
  icon: string;
  color: string;
}

export const SMART_LISTS: SmartList[] = [
  { id: 'myday', name: 'My Day', icon: 'sunny-outline', color: '#f2b45c' },
  { id: 'important', name: 'Important', icon: 'star-outline', color: '#e4788b' },
  { id: 'all', name: 'All tasks', icon: 'layers-outline', color: '#9d9be8' },
];
