import { Component, computed, input, output, signal } from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  checkmark,
  locationOutline,
  notificationsOutline,
  pencil,
  repeat,
  sunnyOutline,
  timeOutline,
} from 'ionicons/icons';

import {
  daysBetween,
  describeRepeat,
  formatDueDate,
  formatShortDate,
  formatTime,
  todayISO,
} from '../../core/date.util';
import type { Task, TaskList } from '../../core/models';
import { accentText } from '../../core/theme.util';

/** How long the completing animation runs before `complete` is emitted. */
export const COMPLETE_ANIMATION_MS = 420;

const ROSE = 'var(--app-rose-text)';
const AMBER = 'var(--app-amber-text)';
const VIOLET = 'var(--app-violet-text)';

interface MetaSegment {
  icon?: string;
  /** Empty for icon-only segments such as the repeat marker. */
  label: string;
  tone: string;
}

/** "HH:mm" for the reminder, or empty when the timestamp is unusable. */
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

/** Lowercase relative day used by the list-origin hint, e.g. "today". */
export function relativeDayLower(value: string, today = todayISO()): string {
  const diff = daysBetween(today, value);
  if (diff === 0) {
    return 'today';
  }
  if (diff === 1) {
    return 'tomorrow';
  }
  if (diff === -1) {
    return 'yesterday';
  }
  if (diff > 1 && diff < 7) {
    return `in ${diff} days`;
  }
  return formatShortDate(value).toLowerCase();
}

/**
 * One task row: complete ring, title, a single coloured meta line, select and
 * edit. Purely presentational: it owns only the completion animation and never
 * touches the store or the feedback cues.
 */
@Component({
  selector: 'app-task-row',
  templateUrl: './task-row.component.html',
  styleUrls: ['./task-row.component.scss'],
  imports: [IonIcon],
})
export class TaskRowComponent implements OnDestroy {
  readonly task = input.required<Task>();
  readonly accent = input<string>('#5fd3a8');
  readonly origin = input<TaskList | undefined>(undefined);
  readonly showOrigin = input<boolean>(false);
  readonly isToday = input<boolean>(false);
  readonly isPlanned = input<boolean>(false);
  readonly selected = input<boolean>(false);
  readonly completionNote = input<string | undefined>(undefined);

  readonly complete = output<void>();
  /** Fired on the tap, before the fill animation finishes. */
  readonly completeStart = output<void>();
  // `select` is the documented row action; it is not the DOM `select` event.
  // eslint-disable-next-line @angular-eslint/no-output-native
  readonly select = output<void>();
  readonly edit = output<void>();
  readonly openDetail = output<void>();

  readonly completing = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** The list accent as readable text, distinct from the fill used for rings. */
  readonly accentTextColor = computed(() => accentText(this.accent()));

  /**
   * A single readable meta line, split into icon/text runs for the template.
   * Only one full date is ever shown: the due date, unless the Planned group
   * header already carries it, in which case only the time remains.
   */
  readonly metaSegments = computed<MetaSegment[]>(() => {
    const task = this.task();
    const today = todayISO();
    const accent = this.accentTextColor();
    const segments: MetaSegment[] = [];

    const overdue = !!task.dueDate && task.dueDate < today;
    const dateShown = !!task.dueDate && !this.isPlanned();

    if (dateShown && task.dueDate) {
      const dateLabel = overdue ? `Overdue · ${formatShortDate(task.dueDate)}` : formatDueDate(task.dueDate);
      const time = formatTime(task.dueTime);
      segments.push({
        icon: overdue ? 'alert-circle-outline' : undefined,
        label: time ? `${dateLabel} · ${time}` : dateLabel,
        tone: overdue ? ROSE : accent,
      });
    } else if (this.isPlanned() && task.dueTime) {
      segments.push({ icon: 'time-outline', label: formatTime(task.dueTime), tone: accent });
    }

    if (task.myDay && !this.isToday()) {
      segments.push({ icon: 'sunny-outline', label: 'My Day', tone: AMBER });
    }

    const origin = this.origin();
    if (this.showOrigin() && origin) {
      const day = !dateShown && task.dueDate ? ` · ${relativeDayLower(task.dueDate, today)}` : '';
      segments.push({ label: `${origin.name}${day}`, tone: accentText(origin.color) });
    }

    if (task.repeat) {
      segments.push({ icon: 'repeat', label: '', tone: VIOLET });
    }

    if (task.reminderAt) {
      const time = shortTime(task.reminderAt);
      segments.push({
        icon: 'notifications-outline',
        label: time ? `Remind ${time}` : 'Reminder',
        tone: AMBER,
      });
    }

    const place = task.place?.name ?? task.reminderLocation;
    if (place) {
      segments.push({ icon: 'location-outline', label: place, tone: ROSE });
    }

    return segments;
  });

  /** The meta line as one plain string, useful for tooltips and tests. */
  readonly metaText = computed(() => {
    const task = this.task();
    return this.metaSegments()
      .map((segment) => {
        if (segment.label) {
          return segment.label;
        }
        return segment.icon === 'repeat' && task.repeat ? describeRepeat(task.repeat) : '';
      })
      .filter(Boolean)
      .join(' · ');
  });

  constructor() {
    addIcons({
      alertCircleOutline,
      checkmark,
      locationOutline,
      notificationsOutline,
      pencil,
      repeat,
      sunnyOutline,
      timeOutline,
    });
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }

  /**
   * Plays the fill-and-tick animation, then emits. Undoing or a user who asked
   * for reduced motion emits straight away.
   */
  onCheck(): void {
    if (this.completing()) {
      return;
    }
    if (this.task().done || this.prefersReducedMotion()) {
      this.complete.emit();
      return;
    }
    this.completeStart.emit();
    this.completing.set(true);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.completing.set(false);
      this.complete.emit();
    }, COMPLETE_ANIMATION_MS);
  }

  checkLabel(): string {
    return this.task().done ? `Undo ${this.task().title}` : `Complete ${this.task().title}`;
  }

  emitSelect(): void {
    this.select.emit();
  }

  emitEdit(): void {
    this.edit.emit();
  }

  emitOpenDetail(): void {
    this.openDetail.emit();
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private prefersReducedMotion(): boolean {
    try {
      return (
        typeof window !== 'undefined' &&
        !!window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    } catch {
      return false;
    }
  }
}
