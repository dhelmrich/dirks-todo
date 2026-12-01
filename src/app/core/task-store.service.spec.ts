import { TestBed } from '@angular/core/testing';

import { addDays, todayISO } from './date.util';
import { TaskStore } from './task-store.service';

describe('TaskStore', () => {
  let store: TaskStore;
  let listId: string;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    store = TestBed.inject(TaskStore);
    listId = store.lists()[0].id;
  });

  it('advances repeating tasks by interval, independent of the weekday', () => {
    const task = store.addTask(listId, 'Water the plants', {
      dueDate: '2026-11-30',
      repeat: { interval: 2, unit: 'day' },
    });
    expect(task).toBeTruthy();

    const updated = store.toggleDone(task!.id);
    expect(updated?.done).toBe(false);
    expect(updated?.dueDate).toBe('2026-12-02');
    expect(updated?.history).toHaveLength(1);
    expect(updated?.history?.[0].dueDate).toBe('2026-11-30');
  });

  it('keeps one completed entry per occurrence', () => {
    const task = store.addTask(listId, 'Call mum', {
      dueDate: '2026-11-30',
      repeat: { interval: 1, unit: 'day' },
    })!;

    store.toggleDone(task.id);
    store.toggleDone(task.id);

    const completed = store.completedEntries(listId);
    expect(completed).toHaveLength(2);
    expect(store.openTasks(listId).find((entry) => entry.id === task.id)?.dueDate).toBe('2026-12-02');
  });

  it('moves a medicine reminder to the next occurrence', () => {
    const reminderAt = new Date(2026, 10, 30, 7, 45).toISOString();
    const task = store.addTask(listId, 'Take medicine', {
      dueDate: '2026-11-30',
      dueTime: '08:00',
      reminderAt,
      repeat: { interval: 2, unit: 'day' },
    })!;

    const updated = store.toggleDone(task.id)!;
    expect(updated.dueDate).toBe('2026-12-02');
    const next = new Date(updated.reminderAt!);
    expect([next.getDate(), next.getHours(), next.getMinutes()]).toEqual([2, 7, 45]);
    expect(updated.history?.[0].dueDate).toBe('2026-11-30');
  });

  it('repeats without requiring or creating a reminder', () => {
    const task = store.addTask(listId, 'Every second day', {
      dueDate: '2026-11-30',
      repeat: { interval: 2, unit: 'day' },
    })!;
    expect(task.reminderAt).toBeUndefined();

    const updated = store.toggleDone(task.id)!;
    expect(updated.dueDate).toBe('2026-12-02');
    expect(updated.reminderAt).toBeUndefined();
  });

  it('allows a reminder without recurrence', () => {
    const reminderAt = new Date(2026, 11, 1, 9, 0).toISOString();
    const task = store.addTask(listId, 'One-off reminder', { reminderAt })!;
    expect(task.repeat).toBeNull();
    expect(task.reminderAt).toBe(reminderAt);
  });

  it('keeps list names user-defined and renameable', () => {
    const list = store.addList('Apotheke', '💊', '#5fd3a8');
    store.updateList(list.id, { name: 'My evening doses' });
    expect(store.listById(list.id)?.name).toBe('My evening doses');
    expect(store.listById(list.id)?.emoji).toBe('💊');
  });

  it('plain tasks are done and can be restored', () => {
    const task = store.addTask(listId, 'Buy soap', { dueDate: '2026-11-30' })!;
    const updated = store.toggleDone(task.id)!;
    expect(updated.done).toBe(true);
    expect(store.openTasks(listId).some((entry) => entry.id === task.id)).toBe(false);

    const restore = store.completedEntries(listId).find((entry) => entry.task.id === task.id)!;
    store.restoreCompleted(task.id, restore.completedAt);
    expect(store.openTasks(listId).some((entry) => entry.id === task.id)).toBe(true);
    expect(store.completedEntries(listId).some((entry) => entry.task.id === task.id)).toBe(false);
  });

  it('deleting a list removes its tasks', () => {
    store.addTask(listId, 'Temporary');
    store.deleteList(listId);
    expect(store.lists().some((list) => list.id === listId)).toBe(false);
    expect(store.tasks().some((task) => task.listId === listId)).toBe(false);
  });

  it('Today is My Day plus overdue tasks, not future or undated tasks', () => {
    const today = todayISO();
    const myDay = store.addTask(listId, 'My Day task', { myDay: true })!;
    const overdue = store.addTask(listId, 'Overdue task', { dueDate: addDays(today, -2) })!;
    const future = store.addTask(listId, 'Future task', { dueDate: addDays(today, 3) })!;
    const undated = store.addTask(listId, 'Someday task')!;

    const ids = store.todayTasks().map((task) => task.id);
    expect(ids).toContain(myDay.id);
    expect(ids).toContain(overdue.id);
    expect(ids).not.toContain(future.id);
    expect(ids).not.toContain(undated.id);
    expect(ids.indexOf(overdue.id)).toBeLessThan(ids.indexOf(myDay.id));
  });

  it('Planned contains every open dated task in due-date order', () => {
    const today = todayISO();
    const later = addDays(today, 4);
    const dated = store.addTask(listId, 'Dated task', { dueDate: later })!;
    const undated = store.addTask(listId, 'Undated task')!;
    const done = store.addTask(listId, 'Finished task', { dueDate: today })!;
    store.toggleDone(done.id);

    const tasks = store.plannedTasks();
    expect(tasks.every((task) => !!task.dueDate)).toBe(true);
    expect(tasks.some((task) => task.id === dated.id)).toBe(true);
    expect(tasks.some((task) => task.id === undated.id)).toBe(false);
    expect(tasks.some((task) => task.id === done.id)).toBe(false);

    const dates = tasks.map((task) => task.dueDate!);
    expect(dates).toEqual([...dates].sort((a, b) => a.localeCompare(b)));
  });

  it('completedToday collects finished work from every list', () => {
    const other = store.addList('Other', '📦', '#5fd3a8');
    const completed = store.addTask(other.id, 'Finished elsewhere')!;
    store.toggleDone(completed.id);

    const open = store.addTask(other.id, 'Still open')!;

    const ids = store.completedToday().map((entry) => entry.task.id);
    expect(ids).toContain(completed.id);
    expect(ids).not.toContain(open.id);
  });
});
