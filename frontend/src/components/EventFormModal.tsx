import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { fromDateTimeLocal, toDateTimeLocal } from '../lib/dates';
import type { EventItem } from '../types';
import { Modal } from './Modal';

interface Props {
  /** Present when editing; absent when creating. */
  event?: EventItem;
  categories: string[];
  onClose: () => void;
  onSaved: (event: EventItem) => void;
}

/** Admin form to create or edit an event. Seats are only set on creation; later use "Add seats". */
export function EventFormModal({ event, categories, onClose, onSaved }: Props) {
  const editing = Boolean(event);
  const [form, setForm] = useState({
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? categories[0] ?? 'concert',
    date: event ? toDateTimeLocal(event.date) : '',
    price: event ? String(event.price) : '',
    seatsAvailable: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const details = {
        code: form.code.trim(),
        name: form.name.trim(),
        venue: form.venue.trim(),
        category: form.category,
        date: fromDateTimeLocal(form.date),
        price: Number(form.price),
      };
      const saved = event ? await api.updateEvent(event.id, details) : await api.createEvent({ ...details, seatsAvailable: Number(form.seatsAvailable) });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the event');
      setBusy(false);
    }
  };

  return (
    <Modal title={editing ? 'Edit event' : 'New event'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="e-code" className="field-label">
              Event code
            </label>
            <input id="e-code" className="field" required value={form.code} onChange={set('code')} placeholder="CON-JAZ-02" pattern="[A-Za-z0-9_\-]{2,30}" title="2-30 letters, digits, - or _" />
          </div>
          <div>
            <label htmlFor="e-category" className="field-label">
              Category
            </label>
            <select id="e-category" className="field capitalize" value={form.category} onChange={set('category')}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="e-name" className="field-label">
            Event name
          </label>
          <input id="e-name" className="field" required value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label htmlFor="e-venue" className="field-label">
            Venue
          </label>
          <input id="e-venue" className="field" required value={form.venue} onChange={set('venue')} />
        </div>
        <div>
          <label htmlFor="e-date" className="field-label">
            Date and time
          </label>
          <input id="e-date" type="datetime-local" className="field" required value={form.date} onChange={set('date')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="e-price" className="field-label">
              Ticket price (₹)
            </label>
            <input id="e-price" type="number" min={0} step="0.01" className="field" required value={form.price} onChange={set('price')} />
          </div>
          {!editing && (
            <div>
              <label htmlFor="e-seats" className="field-label">
                Seats available
              </label>
              <input id="e-seats" type="number" min={0} step={1} className="field" required value={form.seatsAvailable} onChange={set('seatsAvailable')} />
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
