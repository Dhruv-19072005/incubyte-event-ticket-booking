import type { Database } from 'better-sqlite3';
import type { Category } from '../schemas/event';

/** What the API returns for an event. `price` is in major units (e.g. 499.5). */
export interface EventRecord {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: Category;
  date: string;
  price: number;
  seatsAvailable: number;
}

interface EventRow {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: Category;
  date: string;
  price_cents: number;
  seats_available: number;
}

const toRecord = (r: EventRow): EventRecord => ({
  id: r.id,
  code: r.code,
  name: r.name,
  venue: r.venue,
  category: r.category,
  date: r.date,
  price: r.price_cents / 100,
  seatsAvailable: r.seats_available,
});

export interface NewEvent {
  code: string;
  name: string;
  venue: string;
  category: Category;
  date: string;
  price: number;
  seatsAvailable: number;
}

const toCents = (price: number) => Math.round(price * 100);

/** Data access for events. Every query ignores soft-deleted rows. */
export function createEventRepository(db: Database) {
  const findById = (id: number): EventRecord | undefined => {
    const row = db.prepare('SELECT * FROM events WHERE id = ? AND deleted_at IS NULL').get(id) as EventRow | undefined;
    return row && toRecord(row);
  };

  return {
    findById,

    findByCode(code: string): EventRecord | undefined {
      const row = db.prepare('SELECT * FROM events WHERE code = ? AND deleted_at IS NULL').get(code) as EventRow | undefined;
      return row && toRecord(row);
    },

    insert(e: NewEvent): EventRecord {
      const info = db
        .prepare(
          `INSERT INTO events (code, name, venue, category, date, price_cents, seats_available)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(e.code, e.name, e.venue, e.category, e.date, toCents(e.price), e.seatsAvailable);
      return findById(Number(info.lastInsertRowid))!;
    },

    /** Upcoming events (date strictly after `nowIso`), soonest first. */
    listUpcoming(nowIso: string): EventRecord[] {
      const rows = db
        .prepare('SELECT * FROM events WHERE deleted_at IS NULL AND date > ? ORDER BY date ASC, id ASC')
        .all(nowIso) as EventRow[];
      return rows.map(toRecord);
    },

    update(id: number, fields: Partial<Omit<NewEvent, 'seatsAvailable'>>): EventRecord | undefined {
      const columns: Record<string, unknown> = {
        code: fields.code,
        name: fields.name,
        venue: fields.venue,
        category: fields.category,
        date: fields.date,
        price_cents: fields.price === undefined ? undefined : toCents(fields.price),
      };
      const entries = Object.entries(columns).filter(([, v]) => v !== undefined);
      if (entries.length > 0) {
        const setClause = entries.map(([col]) => `${col} = ?`).join(', ');
        db.prepare(`UPDATE events SET ${setClause} WHERE id = ? AND deleted_at IS NULL`).run(...entries.map(([, v]) => v), id);
      }
      return findById(id);
    },

    /** Soft delete: the row stays so old bookings still point at a valid event. */
    softDelete(id: number, nowIso: string): boolean {
      return db.prepare('UPDATE events SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL').run(nowIso, id).changes > 0;
    },
  };
}

export type EventRepository = ReturnType<typeof createEventRepository>;
