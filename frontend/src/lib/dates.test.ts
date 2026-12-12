import { describe, expect, it } from 'vitest';
import { dayEndIso, dayStartIso, fromDateTimeLocal, toDateTimeLocal } from './dates';

describe('date helpers (local time)', () => {
  it('dayStartIso is the local midnight at the start of the day', () => {
    expect(new Date(dayStartIso('2026-12-20')).getTime()).toBe(new Date(2026, 11, 20, 0, 0, 0, 0).getTime());
  });

  it('dayEndIso is the last millisecond of the local day', () => {
    expect(new Date(dayEndIso('2026-12-20')).getTime()).toBe(new Date(2026, 11, 20, 23, 59, 59, 999).getTime());
  });

  it('returns an empty string for an empty input (filter not set)', () => {
    expect(dayStartIso('')).toBe('');
    expect(dayEndIso('')).toBe('');
  });

  it('round-trips between an ISO string and a datetime-local value', () => {
    const iso = new Date(2026, 11, 25, 19, 30).toISOString();
    const local = toDateTimeLocal(iso);
    expect(local).toBe('2026-12-25T19:30');
    expect(fromDateTimeLocal(local)).toBe(iso);
  });
});
