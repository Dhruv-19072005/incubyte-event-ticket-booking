# Test report

Generated on 2026-12-12 by running the suites in this repository.

## Summary

| Suite | Command | Files | Tests | Result |
|---|---|---|---|---|
| Backend (Vitest + Supertest, real SQLite file per test) | `cd backend && npm run test:coverage` | 6 | 110 | all passed |
| Frontend (Vitest + Testing Library) | `cd frontend && npm test` | 6 | 32 | all passed |

## Backend output

```
RUN  v5.1.2 /home/claude/event-ticket-booking/backend
      Coverage enabled with v8

 ✓ tests/bookings.test.ts (27 tests) 4664ms
 ✓ tests/events.test.ts (32 tests) 2961ms
 ✓ tests/search.test.ts (20 tests) 1965ms
 ✓ tests/auth.test.ts (14 tests) 1017ms
 ✓ tests/seats.test.ts (10 tests) 953ms
stderr | tests/platform.test.ts > Platform behaviour > does not leak internals on unexpected errors
SqliteError: no such table: users
    at Database.prepare (/home/claude/event-ticket-booking/backend/node_modules/better-sqlite3/lib/methods/wrappers.js:5:21)
    at Object.findByEmail (/home/claude/event-ticket-booking/backend/src/repositories/userRepository.ts:48:22)
    at Object.login (/home/claude/event-ticket-booking/backend/src/services/authService.ts:35:26)
    at /home/claude/event-ticket-booking/backend/src/routes/auth.ts:30:27
    at Layer.handleRequest (/home/claude/event-ticket-booking/backend/node_modules/router/lib/layer.js:169:33)
    at next (/home/claude/event-ticket-booking/backend/node_modules/router/lib/route.js:163:13)
    at Route.dispatch (/home/claude/event-ticket-booking/backend/node_modules/router/lib/route.js:123:3)
    at handle (/home/claude/event-ticket-booking/backend/node_modules/router/index.js:449:11)
    at Layer.handleRequest (/home/claude/event-ticket-booking/backend/node_modules/router/lib/layer.js:169:33)
    at /home/claude/event-ticket-booking/backend/node_modules/router/index.js:309:15 {
  code: 'SQLITE_ERROR'
}

 ✓ tests/platform.test.ts (7 tests) 70ms

 Test Files  6 passed (6)
      Tests  110 passed (110)
   Start at  13:03:48
   Duration  13.95s (tests 89%, import 10%, transform 1%, worker 1%)
```

### Backend coverage

```
% Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   98.49 |    94.69 |   99.03 |     100 |                   
 src               |   97.56 |    94.11 |    90.9 |     100 |                   
  app.ts           |   95.65 |       75 |      75 |     100 | 35                
  config.ts        |     100 |      100 |     100 |     100 |                   
  errors.ts        |     100 |      100 |     100 |     100 |                   
 src/db            |     100 |      100 |     100 |     100 |                   
  database.ts      |     100 |      100 |     100 |     100 |                   
 src/middleware    |   96.42 |    94.44 |     100 |     100 |                   
  auth.ts          |   93.33 |       90 |     100 |     100 | 21                
  errorHandler.ts  |     100 |      100 |     100 |     100 |                   
 src/repositories  |     100 |    93.33 |     100 |     100 |                   
  ...Repository.ts |     100 |      100 |     100 |     100 |                   
  ...Repository.ts |     100 |    95.45 |     100 |     100 | 150               
  ...Repository.ts |     100 |    83.33 |     100 |     100 | 40                
 src/routes        |     100 |      100 |     100 |     100 |                   
  auth.ts          |     100 |      100 |     100 |     100 |                   
  bookings.ts      |     100 |      100 |     100 |     100 |                   
  events.ts        |     100 |      100 |     100 |     100 |                   
 src/schemas       |     100 |      100 |     100 |     100 |                   
  booking.ts       |     100 |      100 |     100 |     100 |                   
  event.ts         |     100 |      100 |     100 |     100 |                   
 src/services      |   97.05 |    93.61 |     100 |     100 |                   
  authService.ts   |   95.65 |       90 |     100 |     100 | 47                
  ...ingService.ts |   94.73 |     91.3 |     100 |     100 | 31,61             
  eventService.ts  |     100 |      100 |     100 |     100 |                   
-------------------|---------|----------|---------|---------|-------------------
```

## Frontend output

```
RUN  v5.1.2 /home/claude/event-ticket-booking/frontend

 ✓ src/components/BookModal.test.tsx (6 tests) 298ms
 ✓ src/pages/BookingsPage.test.tsx (4 tests) 247ms
 ✓ src/components/EventTicket.test.tsx (5 tests) 127ms
 ✓ src/lib/format.test.ts (6 tests) 13ms
 ✓ src/lib/eventStatus.test.ts (7 tests) 4ms
 ✓ src/lib/dates.test.ts (4 tests) 3ms

 Test Files  6 passed (6)
      Tests  32 passed (32)
   Start at  13:04:03
   Duration  4.93s (environment 61%, tests 16%, setup 13%, import 6%, worker 4%, transform 1%)

Environment  jsdom was created 6 times · 2.63s total, 61% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments
```
