import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { BookModal } from '../components/BookModal';
import { EventTicket } from '../components/EventTicket';
import { FiltersBar, hasActiveFilters } from '../components/FiltersBar';
import { EmptyState, ErrorNotice, Loading } from '../components/States';
import { useToast } from '../context/ToastContext';
import { EMPTY_FILTERS, type EventFilters, type EventItem } from '../types';

/** Home page: upcoming events with search, filters and booking. */
export function EventsPage() {
  const toast = useToast();
  const [filters, setFilters] = useState<EventFilters>(EMPTY_FILTERS);
  const [categories, setCategories] = useState<string[]>([]);
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<EventItem | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    api.categories().then(setCategories).catch(() => setCategories([]));
  }, []);

  // Re-query whenever the filters change (debounced so typing doesn't fire a request per key).
  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(
      () => {
        const load = hasActiveFilters(filters) ? api.searchEvents(filters) : api.listEvents();
        load
          .then((list) => {
            if (ignore) return;
            setEvents(list);
            setError(null);
          })
          .catch((err) => {
            if (!ignore) setError(err instanceof ApiError ? err.message : 'Could not load events');
          });
      },
      events === null ? 0 : 300,
    );
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
    // `events === null` only decides the first-load delay, so it is intentionally not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, reloadKey]);

  const handleBooked = useCallback(
    (b: { tickets: number }, updated: EventItem) => {
      setEvents((list) => list?.map((e) => (e.id === updated.id ? updated : e)) ?? list);
      setBooking(null);
      toast.success(`Booked ${b.tickets} ticket${b.tickets === 1 ? '' : 's'} for ${updated.name}`);
    },
    [toast],
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-4xl font-bold md:text-5xl">What’s on</h1>
        <p className="mt-2 max-w-xl text-slate">Pick an event, choose how many tickets, and you’re in. Your bookings are under “My bookings”.</p>
      </header>

      <FiltersBar filters={filters} categories={categories} onChange={setFilters} />

      {error ? (
        <ErrorNotice message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : events === null ? (
        <Loading label="Loading events…" />
      ) : events.length === 0 ? (
        hasActiveFilters(filters) ? (
          <EmptyState title="No events match those filters">Try widening the price range or dates, or clear the filters.</EmptyState>
        ) : (
          <EmptyState title="No upcoming events yet">Check back soon. New events are added by our team regularly.</EmptyState>
        )
      ) : (
        <>
          <p className="text-sm text-slate" aria-live="polite">
            {events.length} event{events.length === 1 ? '' : 's'}
            {hasActiveFilters(filters) ? ' match your filters' : ' coming up'} ·{' '}
            <Link to="/bookings" className="font-semibold text-ultra hover:underline">
              View my bookings
            </Link>
          </p>
          <ul className="space-y-4">
            {events.map((event) => (
              <li key={event.id}>
                <EventTicket event={event} onBook={setBooking} />
              </li>
            ))}
          </ul>
        </>
      )}

      {booking && <BookModal event={booking} onClose={() => setBooking(null)} onBooked={handleBooked} />}
    </div>
  );
}
