import type { DatabaseSync as Database } from 'node:sqlite';
import type { Category, SearchEventsInput } from '../schemas/event';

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

/** Makes user text safe inside a LIKE pattern so '%' and '_' are matched literally. */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (m) => `\\${m}`);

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
        .all(nowIso) as unknown as EventRow[];
      return rows.map(toRecord);
    },

    /** Upcoming events matching every provided filter (AND). Text filters are case-insensitive substrings. */
    search(filters: SearchEventsInput, nowIso: string): EventRecord[] {
      const where = ['deleted_at IS NULL', 'date > ?'];
      const params: (string | number)[] = [nowIso];
      const like = (column: string, text: string) => {
        where.push(`${column} LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(text)}%`);
      };
      if (filters.name) like('name', filters.name);
      if (filters.venue) like('venue', filters.venue);
      if (filters.category) {
        where.push('category = ?');
        params.push(filters.category);
      }
      if (filters.dateFrom) {
        where.push('date >= ?');
        params.push(filters.dateFrom);
      }
      if (filters.dateTo) {
        where.push('date <= ?');
        params.push(filters.dateTo);
      }
      if (filters.minPrice !== undefined) {
        where.push('price_cents >= ?');
        params.push(toCents(filters.minPrice));
      }
      if (filters.maxPrice !== undefined) {
        where.push('price_cents <= ?');
        params.push(toCents(filters.maxPrice));
      }
      const rows = db
        .prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY date ASC, id ASC`)
        .all(...params) as unknown as EventRow[];
      return rows.map(toRecord);
    },

    /**
     * Atomically takes seats. The `seats_available >= ?` guard sits inside the UPDATE itself,
     * so the check and the decrement can never be separated by another request.
     */
    reserveSeats(id: number, seats: number): boolean {
      return (
        db
          .prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND deleted_at IS NULL AND seats_available >= ?')
          .run(seats, id, seats).changes > 0
      );
    },

    /** Atomic increment, so two concurrent admins never overwrite each other. */
    addSeats(id: number, seats: number): EventRecord | undefined {
      db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ? AND deleted_at IS NULL').run(seats, id);
      return findById(id);
    },

    update(id: number, fields: Partial<Omit<NewEvent, 'seatsAvailable'>>): EventRecord | undefined {
      const columns: Record<string, string | number | undefined> = {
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
        db.prepare(`UPDATE events SET ${setClause} WHERE id = ? AND deleted_at IS NULL`).run(...entries.map(([, v]) => v as string | number), id);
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
