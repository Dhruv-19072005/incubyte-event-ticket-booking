import { badRequest, conflict, notFound } from '../errors';
import type { BookingRepository } from '../repositories/bookingRepository';
import type { EventRecord, EventRepository } from '../repositories/eventRepository';
import type { Transaction } from './bookingService';
import { CATEGORIES, type CreateEventInput, type SearchEventsInput, type UpdateEventInput } from '../schemas/event';

type Clock = () => Date;

/** Business rules for events. */
export function createEventService(events: EventRepository, bookings: BookingRepository, now: Clock, transaction: Transaction) {
  const assertInFuture = (dateIso: string) => {
    if (new Date(dateIso).getTime() <= now().getTime()) {
      throw badRequest('EVENT_IN_PAST', 'Event date and time must be in the future');
    }
  };

  /** Codes are compared case-insensitively by storing them upper-cased. */
  const normaliseCode = (code: string) => code.trim().toUpperCase();

  const assertCodeFree = (code: string, ignoreId?: number) => {
    const existing = events.findByCode(code);
    if (existing && existing.id !== ignoreId) {
      throw conflict('EVENT_CODE_TAKEN', `Event code "${code}" is already used by another event`);
    }
  };

  const get = (id: number): EventRecord => {
    const event = events.findById(id);
    if (!event) throw notFound('Event');
    return event;
  };

  return {
    get,

    listUpcoming: (): EventRecord[] => events.listUpcoming(now().toISOString()),

    search: (filters: SearchEventsInput): EventRecord[] => events.search(filters, now().toISOString()),

    categories: (): readonly string[] => CATEGORIES,

    addSeats(id: number, seats: number): EventRecord {
      const event = get(id);
      if (new Date(event.date).getTime() <= now().getTime()) {
        throw conflict('EVENT_STARTED', 'Cannot add seats to an event that has already started');
      }
      return events.addSeats(id, seats)!;
    },

    create(input: CreateEventInput): EventRecord {
      const code = normaliseCode(input.code);
      const date = new Date(input.date).toISOString();
      assertInFuture(date);
      assertCodeFree(code);
      return events.insert({ ...input, code, date });
    },

    update(id: number, input: UpdateEventInput): EventRecord {
      get(id);
      const fields = { ...input };
      if (input.code !== undefined) {
        fields.code = normaliseCode(input.code);
        assertCodeFree(fields.code, id);
      }
      if (input.date !== undefined) {
        fields.date = new Date(input.date).toISOString();
        assertInFuture(fields.date);
      }
      return events.update(id, fields)!;
    },

    remove(id: number): void {
      get(id);
      // Confirmed bookings are cancelled with the event; they stay in users' history.
      transaction(() => {
        const nowIso = now().toISOString();
        bookings.cancelAllForEvent(id, nowIso);
        events.softDelete(id, nowIso);
      });
    },
  };
}

export type EventService = ReturnType<typeof createEventService>;
