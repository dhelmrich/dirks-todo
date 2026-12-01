import { Component, computed, input, output } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  checkmark,
  close,
  folderOutline,
  locationOutline,
  notificationsOutline,
  readerOutline,
  repeat,
  starOutline,
  trashOutline,
} from 'ionicons/icons';

import { describeRepeat, formatDueDate } from '../../core/date.util';
import type { Task } from '../../core/models';

export type OrbitAction =
  'schedule' | 'remind' | 'place' | 'repeat' | 'delete' | 'move' | 'priority' | 'notes' | 'complete' | 'rename';

interface OrbitButton {
  id: OrbitAction;
  label: string;
  icon: string;
  tone: string;
}

/**
 * Full-screen edit orbit: the task sits in the centre and eight actions are
 * arranged around it. The component is presentational; the page owns the task
 * data and handles the emitted action.
 */
@Component({
  selector: 'app-task-orbit',
  templateUrl: './task-orbit.component.html',
  styleUrls: ['./task-orbit.component.scss'],
  imports: [IonIcon],
})
export class TaskOrbitComponent {
  readonly task = input.required<Task>();
  readonly dismiss = output<void>();
  readonly action = output<OrbitAction>();

  readonly buttons: OrbitButton[] = [
    { id: 'notes', label: 'Notes', icon: 'reader-outline', tone: 'var(--app-violet-text)' },
    { id: 'schedule', label: 'Schedule', icon: 'calendar-outline', tone: 'var(--app-accent-text)' },
    { id: 'remind', label: 'Remind', icon: 'notifications-outline', tone: 'var(--app-amber-text)' },
    { id: 'place', label: 'Place', icon: 'location-outline', tone: 'var(--app-rose-text)' },
    { id: 'priority', label: 'Priority', icon: 'star-outline', tone: 'var(--app-amber-text)' },
    { id: 'repeat', label: 'Repeat', icon: 'repeat', tone: 'var(--app-violet-text)' },
    { id: 'move', label: 'Move', icon: 'folder-outline', tone: 'var(--app-blue-text)' },
    { id: 'delete', label: 'Delete', icon: 'trash-outline', tone: 'var(--app-rose-text)' },
  ];

  readonly meta = computed(() => {
    const task = this.task();
    const parts: string[] = [];
    if (task.dueDate) {
      parts.push(formatDueDate(task.dueDate));
    }
    if (task.dueTime) {
      parts.push(task.dueTime);
    }
    if (task.repeat) {
      parts.push(describeRepeat(task.repeat));
    }
    if (task.reminderLocation || task.place) {
      parts.push(task.place?.name ?? task.reminderLocation ?? '');
    }
    return parts.filter(Boolean).join(' · ');
  });

  constructor() {
    addIcons({
      calendarOutline,
      checkmark,
      close,
      folderOutline,
      locationOutline,
      notificationsOutline,
      readerOutline,
      repeat,
      starOutline,
      trashOutline,
    });
  }

  emit(action: OrbitAction): void {
    this.action.emit(action);
  }
}
