import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventFormModal } from '../components/EventFormModal';
import { PlusIcon } from '../components/icons';
import { EmptyState, ErrorNotice, Loading } from '../components/States';
import { useToast } from '../context/ToastContext';
import { formatDateTime, formatPrice } from '../lib/format';
import type { EventItem } from '../types';

type Dialog = { kind: 'create' } | { kind: 'edit'; event: EventItem } | { kind: 'seats'; event: EventItem } | { kind: 'delete'; event: EventItem } | null;

/** Admin-only: create, edit and delete events, and add seats. */
export function AdminPage() {
  const toast = useToast();
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .listEvents()
      .then((list) => {
        setEvents(list);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load events'));
  }, []);

  useEffect(() => {
    load();
    api.categories().then(setCategories).catch(() => setCategories([]));
  }, [load]);

  const close = () => {
    setDialog(null);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (dialog?.kind !== 'delete') return;
    setBusy(true);
    setDeleteError(null);
    try {
      await api.deleteEvent(dialog.event.id);
      toast.success(`Deleted “${dialog.event.name}”`);
      close();
      load();
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Could not delete the event');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold md:text-5xl">Manage events</h1>
          <p className="mt-2 text-slate">Add events, fix details, open more seats or remove an event.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: 'create' })}>
          <PlusIcon /> New event
        </button>
      </header>

      {error ? (
        <ErrorNotice message={error} onRetry={load} />
      ) : events === null ? (
        <Loading label="Loading events…" />
      ) : events.length === 0 ? (
        <EmptyState title="No upcoming events">Create the first one with “New event”.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-stub">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <caption className="sr-only">Upcoming events</caption>
            <thead className="border-b border-line bg-paper text-slate">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Event</th>
                <th scope="col" className="px-4 py-3 font-medium">When</th>
                <th scope="col" className="px-4 py-3 font-medium">Price</th>
                <th scope="col" className="px-4 py-3 font-medium">Seats left</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-semibold">{e.name}</p>
                    <p className="text-slate">
                      {e.code} · <span className="capitalize">{e.category}</span> · {e.venue}
                    </p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(e.date)}</td>
                  <td className="px-4 py-3">{formatPrice(e.price)}</td>
                  <td className="px-4 py-3 font-semibold">{e.seatsAvailable}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button type="button" className="btn btn-ghost min-h-9 px-3" onClick={() => setDialog({ kind: 'seats', event: e })} aria-label={`Add seats to ${e.name}`}>
                        Add seats
                      </button>
                      <button type="button" className="btn btn-ghost min-h-9 px-3" onClick={() => setDialog({ kind: 'edit', event: e })} aria-label={`Edit ${e.name}`}>
                        Edit
                      </button>
                      <button type="button" className="btn btn-ghost min-h-9 px-3 text-danger hover:border-danger hover:text-danger" onClick={() => setDialog({ kind: 'delete', event: e })} aria-label={`Delete ${e.name}`}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <EventFormModal
          event={dialog.kind === 'edit' ? dialog.event : undefined}
          categories={categories}
          onClose={close}
          onSaved={(saved) => {
            toast.success(dialog.kind === 'edit' ? `Saved “${saved.name}”` : `Created “${saved.name}”`);
            close();
            load();
          }}
        />
      )}
      {dialog?.kind === 'seats' && (
        <AddSeatsModal
          event={dialog.event}
          onClose={close}
          onAdded={(updated, added) => {
            toast.success(`Added ${added} seat${added === 1 ? '' : 's'}. ${updated.name} now has ${updated.seatsAvailable}`);
            close();
            load();
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog title="Delete this event?" confirmLabel="Delete event" cancelLabel="Keep event" busy={busy} error={deleteError} onConfirm={confirmDelete} onClose={close}>
          <p>
            <strong className="text-ink">{dialog.event.name}</strong> will be removed from the site. Any confirmed bookings for it are cancelled automatically and stay in customers’ history.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
