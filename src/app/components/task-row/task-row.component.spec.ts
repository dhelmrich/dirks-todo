import { TestBed, type ComponentFixture } from '@angular/core/testing';

import { addDays, formatShortDate, todayISO } from '../../core/date.util';
import type { Task, TaskList } from '../../core/models';

import { TaskRowComponent, relativeDayLower } from './task-row.component';

const shopping: TaskList = {
  id: 'list-1',
  name: 'Shopping',
  emoji: '🛒',
  color: '#7fb7e8',
};

const task: Task = {
  id: 'task-1',
  listId: 'list-1',
  title: 'Buy oat milk',
  important: false,
  myDay: true,
  done: false,
  // Relative to the real date so "Today" and the origin hint stay stable.
  dueDate: todayISO(),
  dueTime: '18:30',
  repeat: { interval: 2, unit: 'day' },
  reminderAt: `${todayISO()}T09:00:00`,
  createdAt: '2026-11-30T08:00:00.000Z',
};

describe('TaskRowComponent', () => {
  async function create(overrides: Partial<Record<string, unknown>> = {}): Promise<ComponentFixture<TaskRowComponent>> {
    await TestBed.configureTestingModule({ imports: [TaskRowComponent] }).compileComponents();
    const fixture = TestBed.createComponent(TaskRowComponent);
    fixture.componentRef.setInput('task', task);
    for (const [key, value] of Object.entries(overrides)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return fixture;
  }

  it('builds one meta line with the due date, repeat and reminder', async () => {
    const fixture = await create({ isToday: true });

    expect(fixture.componentInstance.metaSegments().map((segment) => segment.label)).toEqual([
      'Today · 18:30',
      '',
      'Remind 09:00',
    ]);
    expect(fixture.componentInstance.metaText()).toBe('Today · 18:30 · Every 2 days · Remind 09:00');
  });

  it('marks an overdue due date in rose and keeps only one full date', async () => {
    const overdue = addDays(todayISO(), -2);
    const fixture = await create({
      isToday: true,
      task: { ...task, dueDate: overdue, dueTime: undefined, myDay: false },
    });

    const first = fixture.componentInstance.metaSegments()[0];
    expect(first.label).toBe(`Overdue · ${formatShortDate(overdue)}`);
    expect(first.tone).toBe('var(--app-rose-text)');
  });

  it('adds the My Day marker outside the Today view', async () => {
    const fixture = await create({ isToday: false });
    const labels = fixture.componentInstance.metaSegments().map((segment) => segment.label);
    expect(labels[1]).toBe('My Day');
  });

  it('shows the list origin with a lowercase relative day in the planned view', async () => {
    const fixture = await create({ isPlanned: true, showOrigin: true, origin: shopping });
    const labels = fixture.componentInstance.metaSegments().map((segment) => segment.label);

    // The Planned group header owns the date, so the row keeps the time only.
    expect(labels).toEqual(['18:30', 'My Day', 'Shopping · today', '', 'Remind 09:00']);
  });

  it('renders the title, meta and the option buttons', async () => {
    const fixture = await create({ isToday: true });
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.title')?.textContent?.trim()).toBe('Buy oat milk');
    expect(element.querySelector('.meta')?.textContent).toContain('Today · 18:30');
    expect(element.querySelector('.row-btn.select')?.getAttribute('aria-pressed')).toBe('false');
    expect(element.querySelector('.row-btn.edit')?.getAttribute('aria-label')).toBe('Edit Buy oat milk options');
    expect(element.querySelector('.body')?.getAttribute('aria-label')).toBe('Open Buy oat milk details');
  });

  it('emits select, edit and open detail', async () => {
    const fixture = await create({ isToday: true });
    const events: string[] = [];
    fixture.componentInstance.select.subscribe(() => events.push('select'));
    fixture.componentInstance.edit.subscribe(() => events.push('edit'));
    fixture.componentInstance.openDetail.subscribe(() => events.push('detail'));

    const element = fixture.nativeElement as HTMLElement;
    element.querySelector('.row-btn.select')?.dispatchEvent(new Event('click'));
    element.querySelector('.row-btn.edit')?.dispatchEvent(new Event('click'));
    element.querySelector('.body')?.dispatchEvent(new Event('click'));

    expect(events).toEqual(['select', 'edit', 'detail']);
  });

  it('emits complete straight away when undoing a done task', async () => {
    const fixture = await create({ isToday: true, task: { ...task, done: true } });
    let completed = 0;
    fixture.componentInstance.complete.subscribe(() => (completed += 1));

    fixture.nativeElement.querySelector('.check')?.click();

    expect(completed).toBe(1);
  });

  it('starts the animation instead of completing an open task immediately', async () => {
    const fixture = await create({ isToday: true });
    let completed = 0;
    fixture.componentInstance.complete.subscribe(() => (completed += 1));

    fixture.componentInstance.onCheck();

    expect(completed).toBe(0);
    expect(fixture.componentInstance.completing()).toBe(true);
    fixture.destroy();
  });

  it('keeps the completion note visible', async () => {
    const fixture = await create({ isToday: true, completionNote: 'Done · next Tomorrow' });
    expect(fixture.nativeElement.querySelector('.completion-note')?.textContent?.trim()).toBe('Done · next Tomorrow');
  });

  it('formats the origin relative day in lowercase', () => {
    expect(relativeDayLower(todayISO())).toBe('today');
    expect(relativeDayLower(addDays(todayISO(), 1))).toBe('tomorrow');
    expect(relativeDayLower(addDays(todayISO(), -1))).toBe('yesterday');
  });
});
