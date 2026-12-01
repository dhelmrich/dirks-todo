import { TestBed, type ComponentFixture } from '@angular/core/testing';

import { todayISO } from '../../core/date.util';
import type { Task, TaskList } from '../../core/models';

import { TaskDetailComponent } from './task-detail.component';

const list: TaskList = {
  id: 'list-1',
  name: 'Shopping',
  emoji: '🛒',
  color: '#7fb7e8',
};

const task: Task = {
  id: 'task-1',
  listId: 'list-1',
  title: 'Buy oat milk',
  notes: 'The barista one',
  important: false,
  myDay: true,
  done: false,
  dueDate: todayISO(),
  dueTime: '18:30',
  repeat: { interval: 2, unit: 'day' },
  reminderAt: `${todayISO()}T09:00:00`,
  place: { name: 'Corner store', lat: 52.5, lng: 13.4, radiusMeters: 120, trigger: 'arrive' },
  createdAt: '2026-11-30T08:00:00.000Z',
};

describe('TaskDetailComponent', () => {
  async function create(): Promise<ComponentFixture<TaskDetailComponent>> {
    await TestBed.configureTestingModule({ imports: [TaskDetailComponent] }).compileComponents();
    const fixture = TestBed.createComponent(TaskDetailComponent);
    fixture.componentRef.setInput('task', task);
    fixture.componentRef.setInput('list', list);
    fixture.detectChanges();
    return fixture;
  }

  it('seeds the drafts from the task and saves trimmed values', async () => {
    const fixture = await create();
    const payloads: Partial<Task>[] = [];
    let dismissed = false;
    fixture.componentInstance.save.subscribe((payload) => payloads.push(payload));
    fixture.componentInstance.dismiss.subscribe(() => (dismissed = true));

    fixture.componentInstance.title.set('  Buy oat milk  ');
    fixture.componentInstance.notes.set('  The barista one  ');
    fixture.componentInstance.saveChanges();

    expect(payloads).toEqual([{ title: 'Buy oat milk', notes: 'The barista one' }]);
    expect(dismissed).toBe(true);
  });

  it('keeps the original title and drops empty notes', async () => {
    const fixture = await create();
    const payloads: Partial<Task>[] = [];
    fixture.componentInstance.save.subscribe((payload) => payloads.push(payload));

    fixture.componentInstance.title.set('   ');
    fixture.componentInstance.notes.set('   ');
    fixture.componentInstance.saveChanges();

    expect(payloads).toEqual([{ title: 'Buy oat milk', notes: undefined }]);
  });

  it('summarises due date, repeat, reminder and place', async () => {
    const fixture = await create();
    const component = fixture.componentInstance;

    expect(component.dueSummary()).toBe('Today · 18:30');
    expect(component.repeatSummary()).toBe('Every 2 days');
    expect(component.reminderSummary()).toBe('Today · 09:00');
    expect(component.placeSummary()).toBe('Corner store');
  });

  it('falls back for an unscheduled task', async () => {
    const fixture = await create();
    fixture.componentRef.setInput('task', {
      ...task,
      dueDate: undefined,
      dueTime: undefined,
      repeat: null,
      reminderAt: undefined,
      place: undefined,
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.dueSummary()).toBe('No due date');
    expect(fixture.componentInstance.repeatSummary()).toBe('Does not repeat');
    expect(fixture.componentInstance.reminderSummary()).toBe('No reminder');
    expect(fixture.componentInstance.placeSummary()).toBe('No place');
  });

  it('emits the metadata shortcuts and the delete action', async () => {
    const fixture = await create();
    const events: string[] = [];
    fixture.componentInstance.schedule.subscribe(() => events.push('schedule'));
    fixture.componentInstance.repeat.subscribe(() => events.push('repeat'));
    fixture.componentInstance.remind.subscribe(() => events.push('remind'));
    fixture.componentInstance.place.subscribe(() => events.push('place'));
    fixture.componentInstance.openOrbit.subscribe(() => events.push('orbit'));
    fixture.componentInstance.delete.subscribe(() => events.push('delete'));

    fixture.nativeElement.querySelector('[aria-label="Change due date"]').click();
    fixture.nativeElement.querySelector('[aria-label="Change repeat"]').click();
    fixture.nativeElement.querySelector('[aria-label="Change reminder"]').click();
    fixture.nativeElement.querySelector('[aria-label="Change place"]').click();
    fixture.nativeElement.querySelector('.more').click();
    fixture.nativeElement.querySelector('.delete').click();

    expect(events).toEqual(['schedule', 'repeat', 'remind', 'place', 'orbit', 'delete']);
  });

  it('saves from the Done button', async () => {
    const fixture = await create();
    let payload: Partial<Task> | undefined;
    fixture.componentInstance.save.subscribe((value) => (payload = value));

    fixture.nativeElement.querySelector('.done').click();

    expect(payload).toEqual({ title: 'Buy oat milk', notes: 'The barista one' });
  });
});
