import { TestBed, type ComponentFixture } from '@angular/core/testing';

import { todayISO } from '../../core/date.util';
import type { Task } from '../../core/models';

import { TaskOrbitComponent, type OrbitAction } from './task-orbit.component';

const task: Task = {
  id: 'task-1',
  listId: 'list-1',
  title: 'Water the plants',
  important: false,
  myDay: true,
  done: false,
  // Relative to the real date so the centre's "Today" label stays stable.
  dueDate: todayISO(),
  dueTime: '18:30',
  repeat: { interval: 2, unit: 'day' },
  createdAt: '2026-11-30T08:00:00.000Z',
};

describe('TaskOrbitComponent', () => {
  async function create(): Promise<ComponentFixture<TaskOrbitComponent>> {
    await TestBed.configureTestingModule({ imports: [TaskOrbitComponent] }).compileComponents();
    const fixture = TestBed.createComponent(TaskOrbitComponent);
    fixture.componentRef.setInput('task', task);
    fixture.detectChanges();
    return fixture;
  }

  it('shows the eight actions around the task', async () => {
    const fixture = await create();
    const buttons = fixture.nativeElement.querySelectorAll('[data-action]');
    expect(buttons).toHaveLength(8);
    expect(Array.from(buttons).map((button) => (button as HTMLElement).dataset['action'])).toEqual([
      'notes',
      'schedule',
      'remind',
      'place',
      'priority',
      'repeat',
      'move',
      'delete',
    ]);
  });

  it('shows the task title and its schedule in the centre', async () => {
    const fixture = await create();
    expect(fixture.nativeElement.querySelector('.core-title').textContent.trim()).toBe('Water the plants');
    expect(fixture.nativeElement.querySelector('.core-meta').textContent.trim()).toBe('Today · 18:30 · Every 2 days');
  });

  it('emits the tapped orbit action', async () => {
    const fixture = await create();
    const actions: OrbitAction[] = [];
    fixture.componentInstance.action.subscribe((action) => actions.push(action));

    fixture.nativeElement.querySelector('[data-action="schedule"]').click();
    fixture.nativeElement.querySelector('[data-action="delete"]').click();
    fixture.nativeElement.querySelector('.core-check').click();

    expect(actions).toEqual(['schedule', 'delete', 'complete']);
  });

  it('emits rename from the centre title and close from the X', async () => {
    const fixture = await create();
    let renamed = false;
    let closed = false;
    fixture.componentInstance.action.subscribe((action) => {
      renamed = action === 'rename';
    });
    fixture.componentInstance.dismiss.subscribe(() => {
      closed = true;
    });

    fixture.nativeElement.querySelector('.core-title').click();
    fixture.nativeElement.querySelector('.exit').click();

    expect(renamed).toBe(true);
    expect(closed).toBe(true);
  });
});
