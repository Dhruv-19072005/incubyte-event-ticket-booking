import type { DatabaseSync as Database } from 'node:sqlite';
import type { Category } from '../schemas/event';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRecord {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  /** Price of one ticket when the booking was made. */
  ticketPrice: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

/** A booking joined with its event, used by "My Bookings". Includes events that were later deleted. */
export interface BookingWithEvent extends BookingRecord {
  event: { id: number; code: string; name: string; venue: string; category: Category; date: string; deleted: boolean };
}

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  ticket_price_cents: number;
  total_price_cents: number;
  booked_at: string;
  status: BookingStatus;
  cancelled_at: string | null;
}

interface JoinedRow extends BookingRow {
  e_code: string;
  e_name: string;
  e_venue: string;
  e_category: Category;
  e_date: string;
  e_deleted_at: string | null;
}

const toRecord = (r: BookingRow): BookingRecord => ({
  id: r.id,
  userId: r.user_id,
  eventId: r.event_id,
  tickets: r.tickets,
  ticketPrice: r.ticket_price_cents / 100,
  totalPrice: r.total_price_cents / 100,
  bookedAt: r.booked_at,
  status: r.status,
  cancelledAt: r.cancelled_at,
});

export interface NewBooking {
  userId: number;
  eventId: number;
  tickets: number;
  ticketPriceCents: number;
  totalPriceCents: number;
  bookedAt: string;
}

/** Data access for bookings. */
export function createBookingRepository(db: Database) {
  const findById = (id: number): BookingRecord | undefined => {
    const row = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as BookingRow | undefined;
    return row && toRecord(row);
  };

  return {
    findById,

    insert(b: NewBooking): BookingRecord {
      const info = db
        .prepare(
          `INSERT INTO bookings (user_id, event_id, tickets, ticket_price_cents, total_price_cents, booked_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(b.userId, b.eventId, b.tickets, b.ticketPriceCents, b.totalPriceCents, b.bookedAt);
      return findById(Number(info.lastInsertRowid))!;
    },

    listForUser(userId: number): BookingWithEvent[] {
      const rows = db
        .prepare(
          `SELECT b.*, e.code AS e_code, e.name AS e_name, e.venue AS e_venue, e.category AS e_category,
                  e.date AS e_date, e.deleted_at AS e_deleted_at
           FROM bookings b JOIN events e ON e.id = b.event_id
           WHERE b.user_id = ?
           ORDER BY b.booked_at DESC, b.id DESC`,
        )
        .all(userId) as unknown as JoinedRow[];
      return rows.map((r) => ({
        ...toRecord(r),
        event: {
          id: r.event_id,
          code: r.e_code,
          name: r.e_name,
          venue: r.e_venue,
          category: r.e_category,
          date: r.e_date,
          deleted: r.e_deleted_at !== null,
        },
      }));
    },

    /** Only flips confirmed -> cancelled, so a double cancel can never succeed twice. */
    markCancelled(id: number, nowIso: string): boolean {
      return (
        db.prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ? AND status = 'confirmed'").run(nowIso, id)
          .changes > 0
      );
    },

    /** Used when an admin deletes an event. Seats are irrelevant for a deleted event, so none are returned. */
    cancelAllForEvent(eventId: number, nowIso: string): number {
      return Number(
        db.prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE event_id = ? AND status = 'confirmed'").run(nowIso, eventId)
          .changes,
      );
    },
  };
}

export type BookingRepository = ReturnType<typeof createBookingRepository>;
