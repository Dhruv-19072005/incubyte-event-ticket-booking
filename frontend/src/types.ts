export type Role = 'user' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface EventItem {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  date: string;
  price: number;
  seatsAvailable: number;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: number;
  eventId: number;
  tickets: number;
  ticketPrice: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  canCancel: boolean;
  event: { id: number; code: string; name: string; venue: string; category: string; date: string; deleted: boolean };
}

export interface EventFilters {
  name: string;
  venue: string;
  category: string;
  dateFrom: string;
  dateTo: string;
  minPrice: string;
  maxPrice: string;
}

export const EMPTY_FILTERS: EventFilters = { name: '', venue: '', category: '', dateFrom: '', dateTo: '', minPrice: '', maxPrice: '' };
