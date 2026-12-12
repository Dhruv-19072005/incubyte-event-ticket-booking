import { z } from 'zod';

/** Allowed event categories. The frontend reads the same list from GET /api/events/categories. */
export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'workshop', 'festival'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Prices are rupees/dollars with at most two decimals (stored internally as integer minor units). */
const price = z
  .number({ error: 'Price must be a number' })
  .min(0, 'Price cannot be negative')
  .max(10_000_000, 'Price is too large')
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Price can have at most 2 decimal places');

const wholeNumber = (label: string) =>
  z.number({ error: `${label} must be a number` }).int(`${label} must be a whole number`);

export const createEventSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{2,30}$/, 'Code must be 2-30 characters: letters, digits, "-" or "_"'),
  name: z.string().trim().min(1, 'Name is required').max(150),
  venue: z.string().trim().min(1, 'Venue is required').max(150),
  category: z.enum(CATEGORIES, { error: `Category must be one of: ${CATEGORIES.join(', ')}` }),
  date: z.string().datetime({ offset: true, error: 'Date must be an ISO 8601 date-time' }),
  price,
  seatsAvailable: wholeNumber('Seats').min(0, 'Seats cannot be negative').max(1_000_000),
});

/** PUT changes details only. Seats go through POST /:id/add-seats so counts stay auditable. */
export const updateEventSchema = createEventSchema
  .omit({ seatsAvailable: true })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Send at least one field to update');

export const idParamSchema = z.coerce.number().int().positive();

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const addSeatsSchema = z.object({
  seats: wholeNumber('Seats').min(1, 'Seats must be at least 1').max(1_000_000, 'Too many seats at once'),
});

/** HTML forms send empty strings for untouched inputs; treat those as "not provided". */
const blankToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

const optionalText = z.preprocess(blankToUndefined, z.string().trim().max(150).optional());

const optionalPrice = (label: string) =>
  z.preprocess(
    blankToUndefined,
    z.coerce.number({ error: `${label} must be a number` }).min(0, `${label} cannot be negative`).optional(),
  );

/**
 * Accepts a full ISO date-time or a plain YYYY-MM-DD. A plain date means the whole UTC day:
 * start-of-day when used as a lower bound, end-of-day when used as an upper bound.
 */
const dateBound = (label: string, bound: 'start' | 'end') =>
  z.preprocess(
    blankToUndefined,
    z
      .string()
      .transform((value, ctx) => {
        const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
        const iso = dateOnly ? `${value}T${bound === 'start' ? '00:00:00.000' : '23:59:59.999'}Z` : value;
        const parsed = new Date(iso);
        const looksIso = dateOnly || /^\d{4}-\d{2}-\d{2}T/.test(value);
        if (!looksIso || Number.isNaN(parsed.getTime())) {
          ctx.addIssue({ code: 'custom', message: `${label} must be a date (YYYY-MM-DD) or ISO date-time` });
          return z.NEVER;
        }
        return parsed.toISOString();
      })
      .optional(),
  );

export const searchEventsSchema = z
  .object({
    name: optionalText,
    venue: optionalText,
    category: z.preprocess(blankToUndefined, z.enum(CATEGORIES, { error: `Category must be one of: ${CATEGORIES.join(', ')}` }).optional()),
    dateFrom: dateBound('dateFrom', 'start'),
    dateTo: dateBound('dateTo', 'end'),
    minPrice: optionalPrice('minPrice'),
    maxPrice: optionalPrice('maxPrice'),
  })
  .refine((v) => v.minPrice === undefined || v.maxPrice === undefined || v.minPrice <= v.maxPrice, {
    message: 'minPrice cannot be greater than maxPrice',
    path: ['minPrice'],
  })
  .refine((v) => v.dateFrom === undefined || v.dateTo === undefined || v.dateFrom <= v.dateTo, {
    message: 'dateFrom cannot be after dateTo',
    path: ['dateFrom'],
  });

export type SearchEventsInput = z.infer<typeof searchEventsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
