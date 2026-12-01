import { addDays, addMonths, parseISODate, startOfWeek, weekdayOf } from './date.util';
import type { RepeatRule, Task } from './models';

/**
 * The next occurrence strictly after `from` for a repeat rule.
 *
 * Day/week rules add whole days or weeks, so "every 2 days" never depends on
 * the weekday. Weekly rules with explicit weekdays stay inside every nth week.
 * Month/year rules clamp to the last day of the target month.
 */
export function nextOccurrence(from: string, rule: RepeatRule): string {
  const interval = Math.max(1, Math.floor(rule.interval || 1));

  switch (rule.unit) {
    case 'day':
      return addDays(from, interval);

    case 'week': {
      const weekdays = [...new Set(rule.weekdays ?? [])].sort((a, b) => a - b);
      if (!weekdays.length) {
        return addDays(from, interval * 7);
      }

      const anchorWeek = startOfWeek(from);
      for (let offset = 1; offset <= interval * 7 + 7; offset += 1) {
        const candidate = addDays(from, offset);
        const weekDistance = Math.round(
          (new Date(`${startOfWeek(candidate)}T00:00:00`).getTime() - new Date(`${anchorWeek}T00:00:00`).getTime()) /
            (7 * 86_400_000),
        );
        if (weekDistance % interval === 0 && weekdays.includes(weekdayOf(candidate))) {
          return candidate;
        }
      }
      return addDays(from, interval * 7);
    }

    case 'month':
      return addMonths(from, interval);

    case 'year':
      return addMonths(from, interval * 12);
  }
}

/**
 * Move a reminder to the next occurrence of a repeating task.
 *
 * When the task has a due time, the lead between the due time and the reminder
 * is preserved (for example "15 minutes before"). Without a due time the
 * reminder keeps its clock time on the next due date. A reminder without a
 * due date has nothing to anchor to and is dropped.
 */
export function advanceReminder(
  task: Pick<Task, 'dueDate' | 'dueTime' | 'reminderAt'>,
  nextDueDate: string,
): string | undefined {
  if (!task.dueDate || !task.reminderAt) {
    return undefined;
  }
  const reminder = new Date(task.reminderAt);
  if (Number.isNaN(reminder.getTime())) {
    return undefined;
  }

  const next = parseISODate(nextDueDate);
  if (task.dueTime) {
    const [hours, minutes] = task.dueTime.split(':').map(Number);
    const due = parseISODate(task.dueDate);
    due.setHours(hours, minutes, 0, 0);
    const lead = due.getTime() - reminder.getTime();
    next.setHours(hours, minutes, 0, 0);
    return new Date(next.getTime() - lead).toISOString();
  }

  next.setHours(reminder.getHours(), reminder.getMinutes(), 0, 0);
  return next.toISOString();
}
