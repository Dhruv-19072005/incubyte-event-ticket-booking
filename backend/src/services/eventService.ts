import { badRequest, conflict, notFound } from '../errors';
import type { EventRecord, EventRepository } from '../repositories/eventRepository';
import type { CreateEventInput, UpdateEventInput } from '../schemas/event';

type Clock = () => Date;

/** Business rules for events. */
export function createEventService(events: EventRepository, now: Clock) {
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
      events.softDelete(id, now().toISOString());
    },
  };
}

export type EventService = ReturnType<typeof createEventService>;
