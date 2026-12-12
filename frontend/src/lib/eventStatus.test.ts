import { describe, expect, it } from 'vitest';
import { getAvailability } from './eventStatus';

const NOW = new Date('2026-12-12T10:00:00Z');
const hoursFromNow = (h: number) => new Date(NOW.getTime() + h * 3600_000).toISOString();

describe('getAvailability', () => {
  it('is open when the event is in the future and has plenty of seats', () => {
    expect(getAvailability({ date: hoursFromNow(48), seatsAvailable: 100 }, NOW)).toEqual({ state: 'open', canBook: true, label: '100 seats left' });
  });

  it('warns when only a few seats are left', () => {
    const result = getAvailability({ date: hoursFromNow(48), seatsAvailable: 4 }, NOW);
    expect(result).toMatchObject({ state: 'low', canBook: true, label: 'Only 4 left' });
  });

  it('uses singular wording for the last seat', () => {
    expect(getAvailability({ date: hoursFromNow(48), seatsAvailable: 1 }, NOW).label).toBe('Last seat');
  });

  it('is sold out when no seats remain', () => {
    expect(getAvailability({ date: hoursFromNow(48), seatsAvailable: 0 }, NOW)).toEqual({ state: 'sold_out', canBook: false, label: 'Sold out' });
  });

  it('is started (not bookable) once the start time has passed, even with seats left', () => {
    expect(getAvailability({ date: hoursFromNow(-1), seatsAvailable: 50 }, NOW)).toEqual({ state: 'started', canBook: false, label: 'Already started' });
  });

  it('treats an event starting exactly now as started', () => {
    expect(getAvailability({ date: NOW.toISOString(), seatsAvailable: 50 }, NOW).state).toBe('started');
  });

  it('reports started before sold out when both apply', () => {
    expect(getAvailability({ date: hoursFromNow(-1), seatsAvailable: 0 }, NOW).state).toBe('started');
  });
});
