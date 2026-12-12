import { useState } from 'react';
import { api, ApiError } from '../api';
import type { Booking, EventItem } from '../types';
import { formatDateTime, formatPrice, formatTotal } from '../lib/format';
import { Modal } from './Modal';
import { MinusIcon, PlusIcon } from './icons';

interface Props {
  event: EventItem;
  onClose: () => void;
  /** Called with the confirmed booking and the event's fresh seat count. */
  onBooked: (booking: Booking, event: EventItem) => void;
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 1), max);

/** Lets the user choose a ticket quantity (1..seats left) and confirms the booking. */
export function BookModal({ event, onClose, onBooked }: Props) {
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const max = event.seatsAvailable;

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.book(event.id, tickets);
      onBooked(res.booking, res.event);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not complete the booking');
      setBusy(false);
    }
  };

  return (
    <Modal title="Book tickets" onClose={onClose}>
      <p className="font-display text-xl font-semibold">{event.name}</p>
      <p className="mt-1 text-sm text-slate">
        {event.venue} · {formatDateTime(event.date)}
      </p>

      <div className="mt-6">
        <label htmlFor="tickets" className="field-label">
          Number of tickets
        </label>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-ghost w-11 px-0" aria-label="Fewer tickets" disabled={tickets <= 1 || busy} onClick={() => setTickets((t) => clamp(t - 1, max))}>
            <MinusIcon />
          </button>
          <input
            id="tickets"
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            step={1}
            value={tickets}
            disabled={busy}
            onChange={(e) => setTickets(clamp(Math.trunc(Number(e.target.value)) || 1, max))}
            className="field w-20 text-center text-base font-semibold"
          />
          <button type="button" className="btn btn-ghost w-11 px-0" aria-label="More tickets" disabled={tickets >= max || busy} onClick={() => setTickets((t) => clamp(t + 1, max))}>
            <PlusIcon />
          </button>
          <span className="ml-2 text-sm text-slate">{max} available</span>
        </div>
      </div>

      <dl className="mt-6 space-y-2 rounded-xl bg-paper p-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-slate">Price per ticket</dt>
          <dd>{formatPrice(event.price)}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
          <dt>Total</dt>
          <dd data-testid="total">{formatTotal(event.price, tickets)}</dd>
        </div>
      </dl>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          Not now
        </button>
        <button type="button" className="btn btn-primary" onClick={confirm} disabled={busy}>
          {busy ? 'Booking…' : `Book ${tickets} ticket${tickets === 1 ? '' : 's'}`}
        </button>
      </div>
    </Modal>
  );
}
