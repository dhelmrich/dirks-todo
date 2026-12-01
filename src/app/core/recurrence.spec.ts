import { describe, expect, it } from 'vitest';

import { advanceReminder, nextOccurrence } from './recurrence';

describe('nextOccurrence', () => {
  it('adds days without caring about the weekday', () => {
    // Mon 2026-11-30 -> Wed 2026-12-02
    expect(nextOccurrence('2026-11-30', { interval: 2, unit: 'day' })).toBe('2026-12-02');
    expect(nextOccurrence('2026-12-02', { interval: 2, unit: 'day' })).toBe('2026-12-04');
  });

  it('handles weekly rules without explicit weekdays', () => {
    expect(nextOccurrence('2026-11-30', { interval: 1, unit: 'week' })).toBe('2026-12-07');
    expect(nextOccurrence('2026-11-30', { interval: 2, unit: 'week' })).toBe('2026-12-14');
  });

  it('walks to the next selected weekday', () => {
    // Mon 2026-11-30, repeat Mon + Thu
    const rule = { interval: 1, unit: 'week' as const, weekdays: [1, 4] };
    expect(nextOccurrence('2026-11-30', rule)).toBe('2026-12-03');
    expect(nextOccurrence('2026-12-03', rule)).toBe('2026-12-07');
  });

  it('keeps selected weekdays inside every nth week', () => {
    // Every second week on Monday, starting Mon 2026-11-30
    const rule = { interval: 2, unit: 'week' as const, weekdays: [1] };
    expect(nextOccurrence('2026-11-30', rule)).toBe('2026-12-14');
  });

  it('clamps months to the end of the month', () => {
    expect(nextOccurrence('2027-01-31', { interval: 1, unit: 'month' })).toBe('2027-02-28');
    expect(nextOccurrence('2026-11-30', { interval: 3, unit: 'month' })).toBe('2027-02-28');
  });

  it('adds years', () => {
    expect(nextOccurrence('2026-11-30', { interval: 1, unit: 'year' })).toBe('2027-11-30');
  });
});

describe('advanceReminder', () => {
  it('keeps the lead before the next due time', () => {
    const reminderAt = new Date(2026, 10, 30, 7, 45).toISOString();
    const next = advanceReminder({ dueDate: '2026-11-30', dueTime: '08:00', reminderAt }, '2026-12-02');
    expect(localParts(next!)).toEqual([2026, 11, 2, 7, 45]);
  });

  it('keeps the clock time when the task has no due time', () => {
    const reminderAt = new Date(2026, 10, 30, 9, 15).toISOString();
    const next = advanceReminder({ dueDate: '2026-11-30', reminderAt }, '2026-12-02');
    expect(localParts(next!)).toEqual([2026, 11, 2, 9, 15]);
  });

  it('drops a reminder without a due date', () => {
    expect(advanceReminder({ reminderAt: new Date().toISOString() }, '2026-12-02')).toBeUndefined();
  });
});

function localParts(iso: string): number[] {
  const date = new Date(iso);
  return [date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()];
}
