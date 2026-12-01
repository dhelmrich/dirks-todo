const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** A local (not UTC) calendar date as YYYY-MM-DD. */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(value: string, days: number): string {
  const date = parseISODate(value);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Monday-based start of week. */
export function startOfWeek(value: string): string {
  const date = parseISODate(value);
  const weekday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - weekday);
  return toISODate(date);
}

export function addMonths(value: string, months: number): string {
  const date = parseISODate(value);
  const targetDay = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(targetDay, lastDay));
  return toISODate(date);
}

export function weekdayOf(value: string): number {
  return parseISODate(value).getDay();
}

export function daysBetween(from: string, to: string): number {
  const a = parseISODate(from).getTime();
  const b = parseISODate(to).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatTime(value?: string): string {
  if (!value) {
    return '';
  }
  return value;
}

/** Short label such as "Mon, Nov 30" without a year. */
export function formatShortDate(value: string): string {
  const date = parseISODate(value);
  return `${DAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

/** Short label such as "Today", "Tomorrow", "Thu, Nov 26". */
export function formatDueDate(value: string, today = todayISO()): string {
  if (value === today) {
    return 'Today';
  }
  if (value === addDays(today, 1)) {
    return 'Tomorrow';
  }
  const date = parseISODate(value);
  const sameYear = date.getFullYear() === parseISODate(today).getFullYear();
  const base = formatShortDate(value);
  return sameYear ? base : `${base} ${date.getFullYear()}`;
}

export function formatLongDate(value: string): string {
  const date = parseISODate(value);
  return `${DAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/** Short weekday such as "Mon", used in the due-date presets. */
export function shortWeekday(value: string): string {
  return DAYS[parseISODate(value).getDay()];
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return `${formatDueDate(toISODate(date))} ${`${date.getHours()}`.padStart(2, '0')}:${`${date.getMinutes()}`.padStart(2, '0')}`;
}

export function describeRepeat(rule: { interval: number; unit: string; weekdays?: number[] }): string {
  const unit = rule.interval === 1 ? rule.unit : `${rule.unit}s`;
  const weekdays =
    rule.unit === 'week' && rule.weekdays?.length
      ? ` on ${[...rule.weekdays]
          .sort((a, b) => a - b)
          .map((day) => DAYS[day])
          .join(', ')}`
      : '';
  return `Every ${rule.interval > 1 ? `${rule.interval} ` : ''}${unit}${weekdays}`;
}
