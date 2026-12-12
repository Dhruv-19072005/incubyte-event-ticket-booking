import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import type { EventItem } from '../types';
import { Modal } from './Modal';

interface Props {
  event: EventItem;
  onClose: () => void;
  onAdded: (event: EventItem, added: number) => void;
}

export function AddSeatsModal({ event, onClose, onAdded }: Props) {
  const [seats, setSeats] = useState('10');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const count = Number(seats);
      onAdded(await api.addSeats(event.id, count), count);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add seats');
      setBusy(false);
    }
  };

  return (
    <Modal title="Add seats" onClose={onClose}>
      <p className="mb-4 text-sm text-slate">
        <strong className="text-ink">{event.name}</strong> has {event.seatsAvailable} seat{event.seatsAvailable === 1 ? '' : 's'} left.
      </p>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="add-seats" className="field-label">
            Seats to add
          </label>
          <input id="add-seats" type="number" min={1} step={1} required className="field" value={seats} onChange={(e) => setSeats(e.target.value)} />
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Adding…' : 'Add seats'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
