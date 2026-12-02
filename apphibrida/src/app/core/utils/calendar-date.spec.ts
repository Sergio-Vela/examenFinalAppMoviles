import { describe, expect, it } from 'vitest';

import { isCalendarDate, todayInGuatemala } from './calendar-date';

describe('calendar date helpers', () => {
  it('accepts valid calendar dates and leap days', () => {
    expect(isCalendarDate('2024-02-29')).toBe(true);
    expect(isCalendarDate('2026-12-01')).toBe(true);
  });

  it('rejects invalid dates and formats', () => {
    expect(isCalendarDate('2026-02-29')).toBe(false);
    expect(isCalendarDate('2026-13-01')).toBe(false);
    expect(isCalendarDate('12/01/2026')).toBe(false);
  });

  it('returns today as a valid ISO calendar date', () => {
    const date = todayInGuatemala();
    expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(isCalendarDate(date)).toBe(true);
  });
});
