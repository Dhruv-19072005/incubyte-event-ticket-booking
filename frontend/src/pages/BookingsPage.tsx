import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorNotice, Loading } from '../components/States';
import { useToast } from '../context/ToastContext';
import { formatDateTime, formatPrice } from '../lib/format';
import type { Booking } from '../types';

function BookingRow({ booking, onCancel }: { booking: Booking; onCancel: (b: Booking) => void }) {
  const cancelled = booking.status === 'cancelled';
  return (
    <article className={`rounded-xl border border-line bg-stub p-5 ${cancelled ? 'opacity-75' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-semibold">{booking.event.name}</h3>
          <p className="mt-1 text-sm text-slate">
            {booking.event.venue} · {formatDateTime(booking.event.date)}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${cancelled ? 'bg-danger/10 text-danger' : 'bg-ok/10 text-ok'}`}
          data-testid="status"
        >
          {cancelled ? 'Cancelled' : 'Confirmed'}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-dashed border-line pt-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-slate">Tickets</dt>
          <dd className="font-semibold">{booking.tickets}</dd>
        </div>
        <div>
          <dt className="text-slate">Total paid</dt>
          <dd className="font-semibold">{formatPrice(booking.totalPrice)}</dd>
        </div>
        <div>
          <dt className="text-slate">Booked on</dt>
          <dd className="font-semibold">{formatDateTime(booking.bookedAt)}</dd>
        </div>
        <div>
          <dt className="text-slate">Booking ref</dt>
          <dd className="font-semibold">#{booking.id}</dd>
        </div>
      </dl>

      {booking.canCancel && (
        <div className="mt-4 flex justify-end">
          <button type="button" className="btn btn-ghost text-danger hover:border-danger hover:text-danger" onClick={() => onCancel(booking)}>
            Cancel booking
          </button>
        </div>
      )}
    </article>
  );
}

/** The logged-in user's bookings, split into upcoming and history. */
export function BookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .myBookings()
      .then((list) => {
        setBookings(list);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load your bookings'));
  }, []);
  useEffect(load, [load]);

  const confirmCancel = async () => {
    if (!toCancel) return;
    setBusy(true);
    setCancelError(null);
    try {
      await api.cancelBooking(toCancel.id);
      toast.success(`Cancelled your booking for ${toCancel.event.name}`);
      setToCancel(null);
      load();
    } catch (err) {
      setCancelError(err instanceof ApiError ? err.message : 'Could not cancel the booking');
      load(); // the booking may have changed (e.g. the event just started)
    } finally {
      setBusy(false);
    }
  };

  const upcoming = bookings?.filter((b) => b.canCancel) ?? [];
  const history = bookings?.filter((b) => !b.canCancel) ?? [];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-4xl font-bold md:text-5xl">My bookings</h1>
        <p className="mt-2 text-slate">You can cancel a booking any time before the event starts. Tickets go back on sale straight away.</p>
      </header>

      {error ? (
        <ErrorNotice message={error} onRetry={load} />
      ) : bookings === null ? (
        <Loading label="Loading your bookings…" />
      ) : bookings.length === 0 ? (
        <EmptyState title="You haven’t booked anything yet">
          <Link to="/" className="font-semibold text-ultra hover:underline">
            Browse upcoming events
          </Link>{' '}
          to get your first tickets.
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="upcoming-h" className="space-y-4">
            <h2 id="upcoming-h" className="text-2xl font-semibold">
              Upcoming
            </h2>
            {upcoming.length === 0 ? <p className="text-sm text-slate">No upcoming bookings.</p> : upcoming.map((b) => <BookingRow key={b.id} booking={b} onCancel={setToCancel} />)}
          </section>
          {history.length > 0 && (
            <section aria-labelledby="history-h" className="space-y-4">
              <h2 id="history-h" className="text-2xl font-semibold">
                Past and cancelled
              </h2>
              {history.map((b) => (
                <BookingRow key={b.id} booking={b} onCancel={setToCancel} />
              ))}
            </section>
          )}
        </>
      )}

      {toCancel && (
        <ConfirmDialog
          title="Cancel this booking?"
          confirmLabel="Yes, cancel booking"
          busy={busy}
          error={cancelError}
          onConfirm={confirmCancel}
          onClose={() => {
            setToCancel(null);
            setCancelError(null);
          }}
        >
          <p>
            {toCancel.tickets} ticket{toCancel.tickets === 1 ? '' : 's'} for <strong className="text-ink">{toCancel.event.name}</strong> will be cancelled and returned to sale. This can’t be undone.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
