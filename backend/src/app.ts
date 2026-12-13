import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { DatabaseSync as Database } from 'node:sqlite';
import { runInTransaction } from './db/database';
import { authenticate, requireAdmin } from './middleware/auth';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createBookingRepository } from './repositories/bookingRepository';
import { createEventRepository } from './repositories/eventRepository';
import { createUserRepository } from './repositories/userRepository';
import { authRoutes } from './routes/auth';
import { bookingRoutes } from './routes/bookings';
import { eventRoutes } from './routes/events';
import { createAuthService } from './services/authService';
import { createBookingService } from './services/bookingService';
import { createEventService } from './services/eventService';

export interface AppDeps {
  db: Database;
  jwtSecret: string;
  /** Injectable clock so time-dependent rules (past events, cancellation) are testable. */
  now?: () => Date;
  corsOrigin?: string;
}

/** Composition root: wires repositories -> services -> routes. */
export function createApp(deps: AppDeps): Express {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: deps.corsOrigin ?? true }));
  app.use(express.json());

  const users = createUserRepository(deps.db);
  const auth = createAuthService(users, deps.jwtSecret);
  const requireAuth = authenticate(auth, users);
  const now = deps.now ?? (() => new Date());
  const eventRepo = createEventRepository(deps.db);
  const bookingRepo = createBookingRepository(deps.db);
  // Synchronous transactions: check-then-write sequences cannot interleave.
  const transaction = <T>(fn: () => T): T => runInTransaction(deps.db, fn);
  const events = createEventService(eventRepo, bookingRepo, now, transaction);
  const bookings = createBookingService(eventRepo, bookingRepo, now, transaction);

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes(auth, requireAuth));
  app.use('/api/events', eventRoutes(events, requireAuth, requireAdmin));
  app.use('/api', bookingRoutes(bookings, requireAuth));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
