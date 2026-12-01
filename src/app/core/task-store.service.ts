import { Injectable, computed, effect, signal } from '@angular/core';

import { addDays, toISODate, todayISO } from './date.util';
import type { Completion, Place, RepeatRule, SmartListId, Task, TaskList } from './models';
import { advanceReminder, nextOccurrence } from './recurrence';
import { STORE_STATE_VERSION, migrateState, type StoreState } from './state-migration';

const STORAGE_KEY = 'dirkstodo.state.v1';

export interface NewTaskOptions {
  dueDate?: string;
  dueTime?: string;
  reminderAt?: string;
  reminderLocation?: string;
  place?: Place;
  reminderLeadMinutes?: number;
  repeat?: RepeatRule | null;
  myDay?: boolean;
  important?: boolean;
}

export interface CompletedEntry {
  task: Task;
  dueDate?: string;
  dueTime?: string;
  completedAt: string;
}

@Injectable({ providedIn: 'root' })
export class TaskStore {
  private readonly state = signal<StoreState>(this.load());

  readonly lists = computed(() => this.state().lists);
  readonly tasks = computed(() => this.state().tasks);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state()));
      } catch {
        // Storage can be unavailable; keeping the in-memory state is fine.
      }
    });
  }

  listById(id: string): TaskList | undefined {
    return this.lists().find((list) => list.id === id);
  }

  getTask(id: string): Task | undefined {
    return this.taskById(id);
  }

  openTasks(listId: string): Task[] {
    return this.tasks()
      .filter((task) => task.listId === listId && !task.done)
      .sort(byDueDate);
  }

  /**
   * The Today tab: My Day plus anything with a due date before today.
   * Overdue tasks sort first because their due date is older.
   */
  todayTasks(): Task[] {
    const today = todayISO();
    return this.tasks()
      .filter((task) => !task.done && (task.myDay || (!!task.dueDate && task.dueDate < today)))
      .sort(byDueDate);
  }

  /** The Planned tab: every open task that has a due date. */
  plannedTasks(): Task[] {
    return this.tasks()
      .filter((task) => !task.done && !!task.dueDate)
      .sort(byDueDate);
  }

  /**
   * Completed occurrences from every list, newest first. Recurring tasks
   * contribute their history, so this is not the same as "done today".
   */
  completedEntries(listId?: string): CompletedEntry[] {
    const entries: CompletedEntry[] = [];
    for (const task of this.tasks()) {
      if (listId && task.listId !== listId) {
        continue;
      }
      if (task.done) {
        entries.push({
          task,
          dueDate: task.dueDate,
          dueTime: task.dueTime,
          completedAt: task.completedAt ?? task.createdAt,
        });
      }
      for (const completion of task.history ?? []) {
        entries.push({ task, ...completion });
      }
    }
    return entries.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  }

  /** Completed occurrences from any list that were finished today (local date). */
  completedToday(): CompletedEntry[] {
    const today = todayISO();
    return this.completedEntries().filter((entry) => toISODate(new Date(entry.completedAt)) === today);
  }

  /** Open tasks across every list, used by the Lists header. */
  openTaskCount(): number {
    return this.tasks().filter((task) => !task.done).length;
  }

  smartTasks(id: SmartListId): Task[] {
    const tasks = this.tasks().filter((task) => !task.done);
    switch (id) {
      case 'myday':
        return tasks.filter((task) => task.myDay).sort(byDueDate);
      case 'important':
        return tasks.filter((task) => task.important).sort(byDueDate);
      case 'all':
        return tasks.sort(byDueDate);
    }
  }

  smartCount(id: SmartListId): number {
    return this.smartTasks(id).length;
  }

  listCount(listId: string): number {
    return this.tasks().filter((task) => task.listId === listId && !task.done).length;
  }

  addTask(listId: string, title: string, options: NewTaskOptions = {}): Task | undefined {
    const trimmed = title.trim();
    if (!trimmed) {
      return undefined;
    }
    const task: Task = {
      id: crypto.randomUUID(),
      listId,
      title: trimmed,
      important: options.important ?? false,
      myDay: options.myDay ?? (options.dueDate === todayISO() ? true : false),
      done: false,
      dueDate: options.dueDate,
      dueTime: options.dueTime,
      reminderAt: options.reminderAt,
      reminderLocation: options.reminderLocation,
      place: options.place,
      reminderLeadMinutes: options.reminderLeadMinutes,
      repeat: options.repeat ?? null,
      createdAt: new Date().toISOString(),
      history: [],
    };
    this.patch((state) => ({ ...state, tasks: [...state.tasks, task] }));
    return task;
  }

  updateTask(id: string, patch: Partial<Task>): void {
    this.patch((state) => ({
      ...state,
      tasks: state.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
    }));
  }

  toggleImportant(id: string): void {
    const task = this.taskById(id);
    if (task) {
      this.updateTask(id, { important: !task.important });
    }
  }

  toggleMyDay(id: string): void {
    const task = this.taskById(id);
    if (task) {
      this.updateTask(id, { myDay: !task.myDay });
    }
  }

  /**
   * Completing a repeating task advances it to its next occurrence and keeps
   * the finished occurrence in the history. Other tasks are simply done.
   */
  toggleDone(id: string): Task | undefined {
    const task = this.taskById(id);
    if (!task) {
      return undefined;
    }
    if (task.done) {
      this.updateTask(id, { done: false, completedAt: undefined });
      return this.taskById(id);
    }

    const completedAt = new Date().toISOString();
    if (task.repeat) {
      const base = task.dueDate ?? todayISO();
      const completion: Completion = {
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        completedAt,
      };
      const nextDueDate = nextOccurrence(base, task.repeat);
      this.updateTask(id, {
        dueDate: nextDueDate,
        reminderAt: advanceReminder(task, nextDueDate),
        history: [...(task.history ?? []), completion],
      });
      return this.taskById(id);
    }
    this.updateTask(id, { done: true, completedAt });
    return this.taskById(id);
  }

  deleteTask(id: string): void {
    this.patch((state) => ({ ...state, tasks: state.tasks.filter((task) => task.id !== id) }));
  }

  restoreCompleted(taskId: string, completedAt: string): void {
    const task = this.taskById(taskId);
    if (!task) {
      return;
    }
    if (task.done) {
      this.updateTask(taskId, { done: false, completedAt: undefined });
      return;
    }
    this.updateTask(taskId, {
      history: (task.history ?? []).filter((entry) => entry.completedAt !== completedAt),
    });
  }

  addList(name: string, emoji: string, color: string): TaskList {
    const list: TaskList = {
      id: crypto.randomUUID(),
      name: name.trim() || 'New list',
      emoji: emoji || '📋',
      color,
    };
    this.patch((state) => ({ ...state, lists: [...state.lists, list] }));
    return list;
  }

  updateList(id: string, patch: Partial<TaskList>): void {
    this.patch((state) => ({
      ...state,
      lists: state.lists.map((list) => (list.id === id ? { ...list, ...patch } : list)),
    }));
  }

  deleteList(id: string): void {
    this.patch((state) => ({
      ...state,
      lists: state.lists.filter((list) => list.id !== id),
      tasks: state.tasks.filter((task) => task.listId !== id),
    }));
  }

  /** Replaces the whole store, used by a full restore into an empty store. */
  replaceState(state: StoreState): void {
    this.state.set(migrateState(state));
  }

  /**
   * Adds only lists and tasks whose ids are not present yet. Existing entries
   * win, so a merge never overwrites or removes local work.
   */
  mergeState(lists: TaskList[], tasks: Task[]): { addedLists: number; addedTasks: number } {
    const merged = mergeAdditive(this.state(), { lists, tasks });
    if (merged.addedLists > 0 || merged.addedTasks > 0) {
      this.patch((state) => ({ ...state, lists: merged.lists, tasks: merged.tasks }));
    }
    return { addedLists: merged.addedLists, addedTasks: merged.addedTasks };
  }

  private taskById(id: string): Task | undefined {
    return this.tasks().find((task) => task.id === id);
  }

  private patch(updater: (state: StoreState) => StoreState): void {
    this.state.update(updater);
  }

  private load(): StoreState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        const migrated = migrateState(parsed);
        // A stored empty account is still a valid state; only unusable blobs
        // fall through to the seed.
        if (hasStoreArrays(parsed)) {
          return migrated;
        }
      }
    } catch {
      // Fall through to the seed state.
    }
    return seedState();
  }
}

function hasStoreArrays(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const source = raw as Record<string, unknown>;
  return Array.isArray(source['lists']) && Array.isArray(source['tasks']);
}

export interface AdditiveMerge {
  lists: TaskList[];
  tasks: Task[];
  addedLists: number;
  addedTasks: number;
}

/**
 * Union by id: the current store wins and only ids it does not have are
 * appended. Nothing is removed and no existing field is overwritten. Shared by
 * `TaskStore.mergeState` and the JSON restore path.
 */
export function mergeAdditive<
  Current extends { lists: TaskList[]; tasks: Task[] },
  Incoming extends { lists: TaskList[]; tasks: Task[] },
>(current: Current, incoming: Incoming): AdditiveMerge {
  const listIds = new Set(current.lists.map((list) => list.id));
  const taskIds = new Set(current.tasks.map((task) => task.id));
  const lists = [...current.lists];
  const tasks = [...current.tasks];
  let addedLists = 0;
  let addedTasks = 0;

  for (const list of incoming.lists) {
    if (listIds.has(list.id)) {
      continue;
    }
    listIds.add(list.id);
    lists.push(list);
    addedLists += 1;
  }
  for (const task of incoming.tasks) {
    if (taskIds.has(task.id)) {
      continue;
    }
    taskIds.add(task.id);
    tasks.push(task);
    addedTasks += 1;
  }

  return { lists, tasks, addedLists, addedTasks };
}

function byDueDate(a: Task, b: Task): number {
  if (a.dueDate === b.dueDate) {
    return a.createdAt.localeCompare(b.createdAt);
  }
  if (!a.dueDate) {
    return 1;
  }
  if (!b.dueDate) {
    return -1;
  }
  return a.dueDate.localeCompare(b.dueDate);
}

function seedState(): StoreState {
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const later = addDays(today, 3);

  const lists: TaskList[] = [
    { id: 'list-tasks', name: 'Tasks', emoji: '📝', color: '#5fd3a8' },
    { id: 'list-shopping', name: 'Shopping', emoji: '🛒', color: '#f2b45c' },
    { id: 'list-work', name: 'Work', emoji: '💼', color: '#9d9be8' },
  ];

  const tasks: Task[] = [
    {
      id: crypto.randomUUID(),
      listId: 'list-tasks',
      title: 'Set a reminder with the analogue clock',
      important: true,
      myDay: true,
      done: false,
      dueDate: today,
      dueTime: '18:30',
      repeat: null,
      createdAt: new Date().toISOString(),
      history: [],
    },
    {
      id: crypto.randomUUID(),
      listId: 'list-tasks',
      title: 'Water the plants',
      important: false,
      myDay: false,
      done: false,
      dueDate: tomorrow,
      repeat: { interval: 2, unit: 'day' },
      createdAt: new Date().toISOString(),
      history: [],
    },
    {
      id: crypto.randomUUID(),
      listId: 'list-shopping',
      title: 'Oat milk',
      important: false,
      myDay: false,
      done: false,
      dueDate: later,
      repeat: null,
      createdAt: new Date().toISOString(),
      history: [],
    },
    {
      id: crypto.randomUUID(),
      listId: 'list-work',
      title: 'Weekly review',
      important: true,
      myDay: false,
      done: false,
      dueDate: today,
      repeat: { interval: 1, unit: 'week', weekdays: [5] },
      createdAt: new Date().toISOString(),
      history: [],
    },
  ];

  return { version: STORE_STATE_VERSION, lists, tasks };
}
