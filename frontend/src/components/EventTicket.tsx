import type { EventItem } from '../types';
import { formatDateParts, formatPrice } from '../lib/format';
import { getAvailability } from '../lib/eventStatus';
import { PinIcon } from './icons';

interface Props {
  event: EventItem;
  now?: Date;
  onBook: (event: EventItem) => void;
}

/**
 * One event, drawn as a ticket: the date is the stub on the left, torn off along a perforation.
 * Sold-out and already-started events grey out their stub and disable the Book button.
 */
export function EventTicket({ event, now = new Date(), onBook }: Props) {
  const availability = getAvailability(event, now);
  const date = formatDateParts(event.date);
  const inactive = !availability.canBook;

  return (
    <article className="relative grid overflow-hidden rounded-xl border border-line bg-stub md:grid-cols-[7.5rem_1fr_auto]">
      {/* Stub */}
      <div
        className={`flex items-center gap-3 px-5 py-3 text-white md:flex-col md:justify-center md:gap-0 md:px-3 md:py-5 md:text-center ${inactive ? 'bg-slate' : 'bg-ultra'}`}
      >
        <span className="text-sm font-medium opacity-85">{date.weekday}</span>
        <span className="font-display text-4xl font-bold leading-none md:mt-1 md:text-5xl">{date.day}</span>
        <span className="text-sm font-medium opacity-85">{date.month}</span>
        <span className="ml-auto text-sm font-semibold md:ml-0 md:mt-2">{date.time}</span>
      </div>

      {/* Perforation with the two punched notches, desktop only */}
      <span aria-hidden className="pointer-events-none absolute bottom-0 left-[7.5rem] top-0 hidden w-0 border-l-2 border-dashed border-line md:block" />
      <span aria-hidden className="absolute -top-2 left-[calc(7.5rem-0.5rem)] hidden h-4 w-4 rounded-full border border-line bg-paper md:block" />
      <span aria-hidden className="absolute -bottom-2 left-[calc(7.5rem-0.5rem)] hidden h-4 w-4 rounded-full border border-line bg-paper md:block" />

      {/* Details */}
      <div className="min-w-0 p-5 md:pl-8">
        <p className="mb-1 flex items-center gap-2 text-sm text-slate">
          <span className="rounded-full bg-ultra-soft px-2.5 py-0.5 text-xs font-semibold capitalize text-ultra">{event.category}</span>
          <span className="truncate">{event.code}</span>
        </p>
        <h3 className="text-xl font-semibold leading-snug md:text-2xl">{event.name}</h3>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate">
          <PinIcon width={16} height={16} className="shrink-0" />
          <span className="truncate">{event.venue}</span>
        </p>
        <p className={`mt-3 inline-flex items-center gap-2 text-sm font-medium ${availability.state === 'low' ? 'text-ink' : 'text-slate'}`}>
          {availability.state === 'low' && <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-marigold" />}
          {availability.state === 'sold_out' && <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-danger" />}
          {availability.label}
        </p>
      </div>

      {/* Price + action */}
      <div className="flex items-center justify-between gap-4 border-t border-dashed border-line p-5 md:flex-col md:items-end md:justify-center md:border-t-0">
        <p className="font-display text-2xl font-bold">
          {formatPrice(event.price)}
          {event.price > 0 && <span className="ml-1 text-sm font-medium text-slate">/ ticket</span>}
        </p>
        <button
          type="button"
          className="btn btn-primary min-w-28"
          disabled={inactive}
          onClick={() => onBook(event)}
          aria-label={inactive ? `${event.name}: ${availability.label}` : `Book tickets for ${event.name}`}
        >
          {inactive ? availability.label : 'Book'}
        </button>
      </div>
    </article>
  );
}
