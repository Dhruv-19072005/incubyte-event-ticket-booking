export type AvailabilityState = 'open' | 'low' | 'sold_out' | 'started';

export interface Availability {
  state: AvailabilityState;
  /** Whether the Book button should be enabled. */
  canBook: boolean;
  /** Short text shown on the event row. */
  label: string;
}

/** At or below this many seats we nudge the user that the event is nearly full. */
export const LOW_STOCK_THRESHOLD = 10;

/**
 * Single source of truth for "can this event be booked right now?".
 * Mirrors the server rules: started events and sold-out events cannot be booked.
 */
export function getAvailability(event: { date: string; seatsAvailable: number }, now: Date = new Date()): Availability {
  if (new Date(event.date).getTime() <= now.getTime()) {
    return { state: 'started', canBook: false, label: 'Already started' };
  }
  if (event.seatsAvailable <= 0) {
    return { state: 'sold_out', canBook: false, label: 'Sold out' };
  }
  if (event.seatsAvailable === 1) {
    return { state: 'low', canBook: true, label: 'Last seat' };
  }
  if (event.seatsAvailable <= LOW_STOCK_THRESHOLD) {
    return { state: 'low', canBook: true, label: `Only ${event.seatsAvailable} left` };
  }
  return { state: 'open', canBook: true, label: `${event.seatsAvailable} seats left` };
}
