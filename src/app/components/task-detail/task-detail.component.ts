import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  checkmark,
  chevronForward,
  close,
  locationOutline,
  notificationsOutline,
  optionsOutline,
  repeat,
  trashOutline,
} from 'ionicons/icons';

import { describeRepeat, formatDueDate, formatTime, toISODate } from '../../core/date.util';
import type { Task, TaskList } from '../../core/models';
import { accentText } from '../../core/theme.util';

function shortTime(iso: string | undefined): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const hours = `${date.getHours()}`.padStart(2, '0');
  const minutes = `${date.getMinutes()}`.padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Full-screen task detail editor. It is presentational: the page owns the task
 * and the store, this component keeps the draft title/notes and emits a partial
 * task on save. Every metadata row is a shortcut into the matching screen.
 */
@Component({
  selector: 'app-task-detail',
  templateUrl: './task-detail.component.html',
  styleUrls: ['./task-detail.component.scss'],
  imports: [IonIcon],
})
export class TaskDetailComponent {
  readonly task = input.required<Task>();
  readonly list = input<TaskList | undefined>(undefined);
  readonly accent = input<string>('#5fd3a8');
  /** The accent as readable text, for the kicker and the due row. */
  readonly accentTextColor = computed(() => accentText(this.accent()));

  readonly dismiss = output<void>();
  readonly save = output<Partial<Task>>();
  readonly complete = output<void>();
  readonly openOrbit = output<void>();
  readonly schedule = output<void>();
  readonly remind = output<void>();
  readonly repeat = output<void>();
  readonly place = output<void>();
  readonly delete = output<void>();

  /** Local drafts, reset whenever the page hands over a different task. */
  readonly title = linkedSignal(() => this.task().title);
  readonly notes = linkedSignal(() => this.task().notes ?? '');

  readonly listLabel = computed(() => {
    const list = this.list();
    if (!list) {
      return 'Task';
    }
    return `${list.emoji} ${list.name}`.trim();
  });

  readonly dueSummary = computed(() => {
    const task = this.task();
    if (!task.dueDate) {
      return 'No due date';
    }
    const date = formatDueDate(task.dueDate);
    const time = formatTime(task.dueTime);
    return time ? `${date} · ${time}` : date;
  });

  readonly repeatSummary = computed(() => {
    const rule = this.task().repeat;
    return rule ? describeRepeat(rule) : 'Does not repeat';
  });

  readonly reminderSummary = computed(() => {
    const task = this.task();
    const time = shortTime(task.reminderAt);
    if (task.reminderAt && time) {
      return `${formatDueDate(toISODate(new Date(task.reminderAt)))} · ${formatTime(time)}`;
    }
    if (task.reminderAt) {
      return 'Reminder set';
    }
    if (task.place || task.reminderLocation) {
      return 'Place reminder';
    }
    return 'No reminder';
  });

  readonly placeSummary = computed(() => this.task().place?.name ?? this.task().reminderLocation ?? 'No place');

  constructor() {
    addIcons({
      calendarOutline,
      checkmark,
      chevronForward,
      close,
      locationOutline,
      notificationsOutline,
      optionsOutline,
      repeat,
      trashOutline,
    });
  }

  onTitleInput(event: Event): void {
    this.title.set((event.target as HTMLInputElement).value);
  }

  onNotesInput(event: Event): void {
    this.notes.set((event.target as HTMLTextAreaElement).value);
  }

  /** Emits the trimmed draft and asks the page to close the editor. */
  saveChanges(): void {
    this.commitDraft();
    this.dismiss.emit();
  }

  /** Emits the draft without closing, used before opening a metadata screen. */
  commitDraft(): void {
    const title = this.title().trim() || this.task().title;
    const notes = this.notes().trim();
    this.save.emit({ title, notes: notes || undefined });
  }

  openSchedule(): void {
    this.commitDraft();
    this.schedule.emit();
  }

  openReminder(): void {
    this.commitDraft();
    this.remind.emit();
  }

  openRepeat(): void {
    this.commitDraft();
    this.repeat.emit();
  }

  openPlace(): void {
    this.commitDraft();
    this.place.emit();
  }

  openMore(): void {
    this.commitDraft();
    this.openOrbit.emit();
  }

  completeTask(): void {
    this.commitDraft();
    this.complete.emit();
  }

  requestDelete(): void {
    this.delete.emit();
  }
}
