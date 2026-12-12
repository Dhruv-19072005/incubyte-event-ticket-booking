import type { Booking, EventFilters, EventItem, User } from './types';
import { dayEndIso, dayStartIso } from './lib/dates';

const BASE = import.meta.env.VITE_API_URL ?? '';

/** Error thrown for any non-2xx response; `message` is already user-readable. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};
/** Called when the server says the token is no longer valid, so the app can log out. */
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.');
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && authToken && !path.startsWith('/auth/login')) onUnauthorized?.();
    throw new ApiError(res.status, data?.error?.code ?? 'ERROR', data?.error?.message ?? 'Something went wrong');
  }
  return data as T;
}

/** Builds ?a=1&b=2 from only the filters the user actually filled in. */
export function buildSearchQuery(filters: EventFilters): string {
  const params = new URLSearchParams();
  const set = (key: string, value: string) => value.trim() && params.set(key, value.trim());
  set('name', filters.name);
  set('venue', filters.venue);
  set('category', filters.category);
  set('minPrice', filters.minPrice);
  set('maxPrice', filters.maxPrice);
  if (filters.dateFrom) params.set('dateFrom', dayStartIso(filters.dateFrom));
  if (filters.dateTo) params.set('dateTo', dayEndIso(filters.dateTo));
  return params.toString();
}

export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  date: string;
  price: number;
  seatsAvailable?: number;
}

export const api = {
  register: (body: { name: string; email: string; password: string }) =>
    request<{ user: User; token: string }>('/auth/register', { method: 'POST', body }),
  login: (body: { email: string; password: string }) => request<{ user: User; token: string }>('/auth/login', { method: 'POST', body }),
  me: () => request<{ user: User }>('/auth/me'),

  categories: () => request<{ categories: string[] }>('/events/categories').then((r) => r.categories),
  listEvents: () => request<{ events: EventItem[] }>('/events').then((r) => r.events),
  searchEvents: (filters: EventFilters) => request<{ events: EventItem[] }>(`/events/search?${buildSearchQuery(filters)}`).then((r) => r.events),
  createEvent: (body: EventInput) => request<{ event: EventItem }>('/events', { method: 'POST', body }).then((r) => r.event),
  updateEvent: (id: number, body: Partial<Omit<EventInput, 'seatsAvailable'>>) =>
    request<{ event: EventItem }>(`/events/${id}`, { method: 'PUT', body }).then((r) => r.event),
  deleteEvent: (id: number) => request<void>(`/events/${id}`, { method: 'DELETE' }),
  addSeats: (id: number, seats: number) =>
    request<{ event: EventItem }>(`/events/${id}/add-seats`, { method: 'POST', body: { seats } }).then((r) => r.event),

  book: (eventId: number, tickets: number) =>
    request<{ booking: Booking; event: EventItem }>(`/events/${eventId}/book`, { method: 'POST', body: { tickets } }),
  myBookings: () => request<{ bookings: Booking[] }>('/bookings/me').then((r) => r.bookings),
  cancelBooking: (id: number) => request<{ booking: Booking; event: EventItem }>(`/bookings/${id}/cancel`, { method: 'POST' }),
};
