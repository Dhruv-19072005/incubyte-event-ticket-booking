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
