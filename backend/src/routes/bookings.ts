import { Router, type RequestHandler } from 'express';
import { idParamSchema } from '../schemas/event';
import { bookTicketsSchema } from '../schemas/booking';
import type { BookingService } from '../services/bookingService';

/** Mounted at /api. Every route needs a logged-in user. */
export function bookingRoutes(bookings: BookingService, requireAuth: RequestHandler) {
  const router = Router();

  router.post('/events/:id/book', requireAuth, (req, res) => {
    const eventId = idParamSchema.parse(req.params.id);
    const { tickets } = bookTicketsSchema.parse(req.body);
    res.status(201).json(bookings.book(req.user!.id, eventId, tickets));
  });

  router.get('/bookings/me', requireAuth, (req, res) => {
    res.json({ bookings: bookings.listForUser(req.user!.id) });
  });

  router.post('/bookings/:id/cancel', requireAuth, (req, res) => {
    res.json(bookings.cancel(req.user!.id, idParamSchema.parse(req.params.id)));
  });

  return router;
}
