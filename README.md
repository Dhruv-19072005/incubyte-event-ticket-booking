# Gatepass: Event Ticket Booking System

A full-stack event ticket booking app built as a TDD kata. Users register, browse and search upcoming events, book tickets and cancel bookings. Admins manage events and seats.

- **Backend:** Node.js, TypeScript, Express, SQLite (Node’s built-in `node:sqlite`, nothing to compile), JWT auth, Zod validation
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router
- **Tests:** 110 backend and 32 frontend tests (see [docs/TEST_REPORT.md](docs/TEST_REPORT.md))

## Screenshots

**Log in**

![Login](docs/screenshots/login.png)

**Upcoming events** (each event is a ticket; the date is the perforated stub)

![Events](docs/screenshots/events.png)

**Booking dialog** (choose how many tickets; the total updates live)

![Book tickets](docs/screenshots/book.png)

**My bookings** (with a Cancel button while the event has not started)

![My bookings](docs/screenshots/bookings.png)

**Admin: manage events** (add, edit, delete events and add seats)

![Admin](docs/screenshots/admin.png)

## Running it locally

Requirements: Node.js 22.13 or newer (tested on 22 and 24). No C++ build tools needed.

### 1. Backend (http://localhost:4000)

```bash
cd backend
npm install
cp .env.example .env        # optional; sensible defaults exist for development
npm run seed                # creates an admin, a demo user and 10 sample events
npm run dev
```

Seeded accounts:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| User | `demo@example.com` | `Demo@12345` |

Override the admin with `ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed`. Admins cannot be created through the public API, by design.

### 2. Frontend (http://localhost:5173)

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` to `localhost:4000`. For a deployed frontend, set `VITE_API_URL` to the API origin.

### 3. Tests

```bash
cd backend  && npm test            # or: npm run test:coverage
cd frontend && npm test
```

### Environment variables (backend)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `JWT_SECRET` | dev-only value | **Required** when `NODE_ENV=production` |
| `DATABASE_PATH` | `./data/tickets.db` | SQLite file |
| `CORS_ORIGIN` | any | Allowed browser origin |

## API

All endpoints except `auth/*` and `health` need `Authorization: Bearer <token>`. Errors look like `{ "error": { "code": "...", "message": "..." } }`.

| Method and path | Who | Notes |
|---|---|---|
| `POST /api/auth/register` | public | Always creates role `user` |
| `POST /api/auth/login` | public | Returns `{ user, token }` |
| `GET /api/auth/me` | user | Current user |
| `GET /api/events` | user | Upcoming events, soonest first |
| `GET /api/events/search` | user | `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice` (AND-combined, upcoming only) |
| `GET /api/events/categories` | user | Allowed categories |
| `GET /api/events/:id` | user | One event |
| `POST /api/events` | admin | Create |
| `PUT /api/events/:id` | admin | Update details (seats change via add-seats) |
| `DELETE /api/events/:id` | admin | Soft delete; confirmed bookings are cancelled |
| `POST /api/events/:id/add-seats` | admin | `{ "seats": 50 }` |
| `POST /api/events/:id/book` | user | `{ "tickets": 2 }` |
| `GET /api/bookings/me` | user | My bookings with event info and `canCancel` |
| `POST /api/bookings/:id/cancel` | owner only | Returns tickets to the seats |

Status codes: `400` validation, `401` not logged in, `403` wrong role or not your booking, `404` not found, `409` rule conflicts (duplicate code, not enough seats, sold out, event started, already cancelled).

## Business rules and where they are enforced

| Rule | Enforced in | Tested in |
|---|---|---|
| Unique event code (case-insensitive) on create and update | `eventService` plus a partial unique index | `events.test.ts` |
| Tickets must be a whole number from 1 to seats available; rejected requests leave seats unchanged | `schemas/booking.ts`, `bookingService` | `bookings.test.ts` |
| Past events cannot be booked | `bookingService` | `bookings.test.ts` |
| Booking stores user, event, tickets, total (price at booking time x tickets), time, status | `bookingRepository` | `bookings.test.ts` |
| Only the owner can cancel, only before the event starts, never twice; seats are returned | `bookingService` | `bookings.test.ts` |

## Design decisions

- **Layers:** routes (HTTP) -> services (rules) -> repositories (SQL). The app is assembled in one place (`app.ts`), so tests build an isolated app with its own SQLite file.
- **No overselling:** booking runs in one transaction, and the seat decrement is a guarded `UPDATE ... WHERE seats_available >= ?`. A concurrency test covers it.
- **Injectable clock:** time-based rules (past events, cancellation window) are tested deterministically.
- **Money in integer paise**, shown as rupees, so totals never drift (19.99 x 3 = 59.97).
- **Soft-deleted events:** deleting an event keeps old bookings valid and cancels the confirmed ones. A deleted event's code can be reused.
- **Security:** bcrypt password hashes, role never accepted from the client, same error for wrong password and unknown email, Helmet, parameterised SQL with escaped `LIKE` patterns.
- **UI:** each event is drawn as a ticket with the date as a perforated stub. The Book button is disabled with a clear label when the event is sold out or already started, and the booking dialog bounds the quantity to the seats left.

## How TDD was followed

The history is Red -> Green per feature: tests are committed first (failing), then the implementation that makes them pass. See `git log --oneline`: auth, event CRUD, search and add-seats, bookings and cancellation, and the frontend helpers each follow that pattern. A few tests were added after the code to lift coverage, and their commit messages say so.

## Test report

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md): 110 backend tests (about 97% line coverage) and 32 frontend tests, all passing.

## My AI Usage

**Tools used:** Claude (Anthropic), in a single chat session. The full conversation is in the `prompts/` folder.

**How I used it:**
- I gave Claude the assessment PDF. It chose the stack, designed the API and schema, wrote the tests first for each backend feature, then wrote the implementation that made them pass, and committed each step with a `Co-authored-by` trailer.
- Claude also wrote the React frontend (components, pages, styling) and the component tests, the seed script and this README.
- Claude ran the test suites and the production build in its own environment and fixed issues it found (for example a TypeScript config problem and a flaky way of mocking rejected promises in the frontend tests).

**Reflection:**
Claude wrote almost all of the code and tests in this project, following TDD (failing tests first, then the implementation). I ran the finished app on my own Windows machine to check it. I hit a PowerShell script-policy error and an npm install failure caused by a native SQLite package that needed C++ build tools. We fixed that by switching to Node's built-in SQLite, and all 110 backend tests still passed, which showed me why tests make such changes safe. I then tried the app myself: logging in as a user and an admin, creating and booking events, and cancelling bookings. I took the screenshots in this README from my own running copy.

**Responsible use:** every commit that involved AI has the co-author trailer. I will be able to explain the code, the design decisions above and the trade-offs in the interview.
