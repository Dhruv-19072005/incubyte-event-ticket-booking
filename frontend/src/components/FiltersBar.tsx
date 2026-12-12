import type { EventFilters } from '../types';
import { EMPTY_FILTERS } from '../types';

interface Props {
  filters: EventFilters;
  categories: string[];
  onChange: (filters: EventFilters) => void;
}

export const hasActiveFilters = (f: EventFilters) => Object.values(f).some((v) => v.trim() !== '');

/** Search and filter controls. Values are plain strings; the page decides when to query the API. */
export function FiltersBar({ filters, categories, onChange }: Props) {
  const set = (key: keyof EventFilters) => (e: { target: { value: string } }) => onChange({ ...filters, [key]: e.target.value });

  return (
    <form role="search" aria-label="Search events" onSubmit={(e) => e.preventDefault()} className="space-y-4 rounded-xl border border-line bg-stub p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="f-name" className="field-label">
            Event name
          </label>
          <input id="f-name" type="search" className="field" placeholder="e.g. jazz, summit" value={filters.name} onChange={set('name')} />
        </div>
        <div>
          <label htmlFor="f-venue" className="field-label">
            Venue
          </label>
          <input id="f-venue" type="search" className="field" placeholder="e.g. Riverfront" value={filters.venue} onChange={set('venue')} />
        </div>
      </div>

      <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
        {['', ...categories].map((c) => {
          const active = filters.category === c;
          return (
            <button
              key={c || 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ ...filters, category: c })}
              className={`min-h-9 rounded-full border px-4 text-sm font-medium capitalize transition-colors ${active ? 'border-ultra bg-ultra text-white' : 'border-line bg-stub text-slate hover:border-ultra hover:text-ultra'}`}
            >
              {c || 'All'}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div>
          <label htmlFor="f-from" className="field-label">
            From date
          </label>
          <input id="f-from" type="date" className="field" value={filters.dateFrom} max={filters.dateTo || undefined} onChange={set('dateFrom')} />
        </div>
        <div>
          <label htmlFor="f-to" className="field-label">
            To date
          </label>
          <input id="f-to" type="date" className="field" value={filters.dateTo} min={filters.dateFrom || undefined} onChange={set('dateTo')} />
        </div>
        <div>
          <label htmlFor="f-min" className="field-label">
            Min price (₹)
          </label>
          <input id="f-min" type="number" min={0} inputMode="decimal" className="field" value={filters.minPrice} onChange={set('minPrice')} />
        </div>
        <div>
          <label htmlFor="f-max" className="field-label">
            Max price (₹)
          </label>
          <input id="f-max" type="number" min={0} inputMode="decimal" className="field" value={filters.maxPrice} onChange={set('maxPrice')} />
        </div>
      </div>

      {hasActiveFilters(filters) && (
        <button type="button" className="text-sm font-semibold text-ultra underline-offset-4 hover:underline" onClick={() => onChange(EMPTY_FILTERS)}>
          Clear all filters
        </button>
      )}
    </form>
  );
}
