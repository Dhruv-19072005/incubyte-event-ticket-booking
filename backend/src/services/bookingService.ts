import { conflict, forbidden, notFound } from '../errors';
import type { BookingRecord, BookingRepository, BookingWithEvent } from '../repositories/bookingRepository';
import type { EventRecord, EventRepository } from '../repositories/eventRepository';

type Clock = () => Date;
/** Runs a function inside one database transaction (all-or-nothing). */
export type Transaction = <T>(fn: () => T) => T;

export interface BookingView extends BookingWithEvent {
  /** True when the booking is confirmed and its event has not started yet. */
  canCancel: boolean;
}

const toCents = (price: number) => Math.round(price * 100);

/** Booking and cancellation rules. */
export function createBookingService(events: EventRepository, bookings: BookingRepository, now: Clock, transaction: Transaction) {
  const hasStarted = (event: { date: string }) => new Date(event.date).getTime() <= now().getTime();

  return {
    book(userId: number, eventId: number, tickets: number): { booking: BookingRecord; event: EventRecord } {
      return transaction(() => {
        const event = events.findById(eventId);
        if (!event) throw notFound('Event');
        if (hasStarted(event)) throw conflict('EVENT_STARTED', 'This event has already started and can no longer be booked');
        if (event.seatsAvailable === 0) throw conflict('SOLD_OUT', 'This event is sold out');
        if (tickets > event.seatsAvailable) {
          throw conflict('INSUFFICIENT_SEATS', `Only ${event.seatsAvailable} seat(s) left, but you asked for ${tickets}`);
        }
        // The guarded UPDATE is the real protection against overselling; the checks above give nicer messages.
        if (!events.reserveSeats(eventId, tickets)) throw conflict('INSUFFICIENT_SEATS', 'Not enough seats left');

        const ticketPriceCents = toCents(event.price);
        const booking = bookings.insert({
          userId,
          eventId,
          tickets,
          ticketPriceCents,
          totalPriceCents: ticketPriceCents * tickets,
          bookedAt: now().toISOString(),
        });
        return { booking, event: events.findById(eventId)! };
      });
    },

    listForUser(userId: number): BookingView[] {
      return bookings.listForUser(userId).map((b) => ({
        ...b,
        canCancel: b.status === 'confirmed' && !b.event.deleted && !hasStarted(b.event),
      }));
    },

    cancel(userId: number, bookingId: number): { booking: BookingRecord; event: EventRecord } {
      return transaction(() => {
        const booking = bookings.findById(bookingId);
        if (!booking) throw notFound('Booking');
        if (booking.userId !== userId) throw forbidden('You can only cancel your own bookings');
        if (booking.status === 'cancelled') throw conflict('ALREADY_CANCELLED', 'This booking is already cancelled');

        const event = events.findById(booking.eventId);
        if (!event) throw conflict('ALREADY_CANCELLED', 'This event was removed, so the booking is already cancelled');
        if (hasStarted(event)) throw conflict('EVENT_STARTED', 'This event has already started, so the booking can no longer be cancelled');

        bookings.markCancelled(bookingId, now().toISOString());
        events.addSeats(booking.eventId, booking.tickets);
        return { booking: bookings.findById(bookingId)!, event: events.findById(booking.eventId)! };
      });
    },
  };
}

export type BookingService = ReturnType<typeof createBookingService>;
