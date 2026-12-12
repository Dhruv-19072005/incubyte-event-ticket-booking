import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { auth, createAdminToken, createEvent, createTestContext, registerUser, TEST_NOW, type TestContext } from './helpers';

const HOUR = 3600 * 1000;

describe('Bookings API', () => {
  let ctx: TestContext;
  let admin: string;
  let alice: string;
  let bob: string;

  const book = (token: string, eventId: number | string, body: unknown) =>
    request(ctx.app).post(`/api/events/${eventId}/book`).set(auth(token)).send(body as object);
  const seatsOf = async (id: number) =>
    (await request(ctx.app).get(`/api/events/${id}`).set(auth(alice))).body.event.seatsAvailable as number;
  const myBookings = async (token: string) => (await request(ctx.app).get('/api/bookings/me').set(auth(token))).body.bookings;
  const cancel = (token: string, id: number | string) => request(ctx.app).post(`/api/bookings/${id}/cancel`).set(auth(token));

  beforeEach(async () => {
    ctx = createTestContext();
    admin = await createAdminToken(ctx);
    alice = (await registerUser(ctx)).token;
    bob = (await registerUser(ctx)).token;
  });
  afterEach(() => ctx.cleanup());

  describe('POST /api/events/:id/book', () => {
    it('books tickets, stores the booking and reduces seats by that amount', async () => {
      const event = await createEvent(ctx, admin, { price: 250.5, seatsAvailable: 10 });
      const res = await book(alice, event.id, { tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        eventId: event.id,
        tickets: 3,
        ticketPrice: 250.5,
        totalPrice: 751.5,
        status: 'confirmed',
        bookedAt: TEST_NOW.toISOString(),
      });
      expect(res.body.booking.id).toEqual(expect.any(Number));
      expect(res.body.event.seatsAvailable).toBe(7);
      expect(await seatsOf(event.id)).toBe(7);
    });

    it('records the ticket price at booking time, even if the price changes later', async () => {
      const event = await createEvent(ctx, admin, { price: 100, seatsAvailable: 10 });
      const first = await book(alice, event.id, { tickets: 2 });
      await request(ctx.app).put(`/api/events/${event.id}`).set(auth(admin)).send({ price: 400 });
      const second = await book(alice, event.id, { tickets: 1 });

      expect(first.body.booking.totalPrice).toBe(200);
      expect(second.body.booking.totalPrice).toBe(400);
      const stored = await myBookings(alice);
      expect(stored.find((b: { id: number }) => b.id === first.body.booking.id).totalPrice).toBe(200);
    });

    it('requires authentication', async () => {
      const event = await createEvent(ctx, admin);
      const res = await request(ctx.app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
      expect(res.status).toBe(401);
    });

    it.each([
      ['zero', { tickets: 0 }],
      ['negative', { tickets: -2 }],
      ['fractional', { tickets: 1.5 }],
      ['a numeric string', { tickets: '2' }],
      ['null', { tickets: null }],
      ['missing', {}],
    ])('rejects %s tickets with a clear error and leaves seats unchanged', async (_label, body) => {
      const event = await createEvent(ctx, admin, { seatsAvailable: 10 });
      const res = await book(alice, event.id, body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toMatch(/tickets/i);
      expect(await seatsOf(event.id)).toBe(10);
      expect(await myBookings(alice)).toHaveLength(0);
    });

    it('rejects more tickets than seats available and leaves seats unchanged', async () => {
      const event = await createEvent(ctx, admin, { seatsAvailable: 4 });
      const res = await book(alice, event.id, { tickets: 5 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INSUFFICIENT_SEATS');
      expect(res.body.error.message).toContain('4');
      expect(await seatsOf(event.id)).toBe(4);
    });

    it('allows booking exactly the remaining seats, then reports sold out', async () => {
      const event = await createEvent(ctx, admin, { seatsAvailable: 4 });
      expect((await book(alice, event.id, { tickets: 4 })).status).toBe(201);
      expect(await seatsOf(event.id)).toBe(0);

      const res = await book(bob, event.id, { tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SOLD_OUT');
    });

    it('never oversells when requests arrive at the same time', async () => {
      const event = await createEvent(ctx, admin, { seatsAvailable: 10 });
      const results = await Promise.all(Array.from({ length: 5 }, (_, i) => book(i % 2 ? alice : bob, event.id, { tickets: 3 })));
      expect(results.filter((r) => r.status === 201)).toHaveLength(3);
      expect(await seatsOf(event.id)).toBe(1);
    });

    it('rejects booking an event that has already started', async () => {
      const event = await createEvent(ctx, admin, { date: new Date(TEST_NOW.getTime() + HOUR).toISOString(), seatsAvailable: 10 });
      ctx.clock.now = new Date(TEST_NOW.getTime() + 2 * HOUR);
      const res = await book(alice, event.id, { tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_STARTED');
      expect(await seatsOf(event.id)).toBe(10);
    });

    it('treats an event starting right now as started', async () => {
      const event = await createEvent(ctx, admin, { date: new Date(TEST_NOW.getTime() + HOUR).toISOString() });
      ctx.clock.now = new Date(TEST_NOW.getTime() + HOUR);
      expect((await book(alice, event.id, { tickets: 1 })).body.error.code).toBe('EVENT_STARTED');
    });

    it('returns 404 for unknown and deleted events, 400 for a bad id', async () => {
      const event = await createEvent(ctx, admin);
      await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(admin));
      expect((await book(alice, 9999, { tickets: 1 })).status).toBe(404);
      expect((await book(alice, event.id, { tickets: 1 })).status).toBe(404);
      expect((await book(alice, 'abc', { tickets: 1 })).status).toBe(400);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('requires authentication', async () => {
      expect((await request(ctx.app).get('/api/bookings/me')).status).toBe(401);
    });

    it('returns an empty list for a user with no bookings', async () => {
      expect(await myBookings(alice)).toEqual([]);
    });

    it('lists only my bookings, newest first, with event details', async () => {
      const a = await createEvent(ctx, admin, { name: 'Alpha', venue: 'Hall A' });
      const b = await createEvent(ctx, admin, { name: 'Beta' });
      const first = await book(alice, a.id, { tickets: 1 });
      ctx.clock.now = new Date(TEST_NOW.getTime() + 60_000);
      const second = await book(alice, b.id, { tickets: 2 });
      await book(bob, a.id, { tickets: 1 });

      const bookings = await myBookings(alice);
      expect(bookings.map((x: { id: number }) => x.id)).toEqual([second.body.booking.id, first.body.booking.id]);
      expect(bookings[1].event).toMatchObject({ id: a.id, name: 'Alpha', venue: 'Hall A', code: a.code });
      expect(bookings[0].canCancel).toBe(true);
    });

    it('marks bookings as not cancellable once the event has started', async () => {
      const event = await createEvent(ctx, admin, { date: new Date(TEST_NOW.getTime() + HOUR).toISOString() });
      await book(alice, event.id, { tickets: 1 });
      ctx.clock.now = new Date(TEST_NOW.getTime() + 2 * HOUR);
      expect((await myBookings(alice))[0].canCancel).toBe(false);
    });

    it('cancels bookings automatically when an admin deletes the event, but keeps them in history', async () => {
      const event = await createEvent(ctx, admin, { name: 'Cancelled Show' });
      await book(alice, event.id, { tickets: 2 });
      await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(admin));

      const [booking] = await myBookings(alice);
      expect(booking.status).toBe('cancelled');
      expect(booking.canCancel).toBe(false);
      expect(booking.event.name).toBe('Cancelled Show');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('lets the owner cancel: status changes and tickets return to the seats', async () => {
      const event = await createEvent(ctx, admin, { seatsAvailable: 10 });
      const { body } = await book(alice, event.id, { tickets: 4 });
      expect(await seatsOf(event.id)).toBe(6);

      const res = await cancel(alice, body.booking.id);
      expect(res.status).toBe(200);
      expect(res.body.booking).toMatchObject({ id: body.booking.id, status: 'cancelled' });
      expect(res.body.booking.cancelledAt).toBe(TEST_NOW.toISOString());
      expect(res.body.event.seatsAvailable).toBe(10);
      expect(await seatsOf(event.id)).toBe(10);
    });

    it('makes the freed seats bookable again', async () => {
      const event = await createEvent(ctx, admin, { seatsAvailable: 2 });
      const { body } = await book(alice, event.id, { tickets: 2 });
      expect((await book(bob, event.id, { tickets: 1 })).status).toBe(409);
      await cancel(alice, body.booking.id);
      expect((await book(bob, event.id, { tickets: 2 })).status).toBe(201);
    });

    it('forbids cancelling someone else’s booking, even for an admin', async () => {
      const event = await createEvent(ctx, admin, { seatsAvailable: 10 });
      const { body } = await book(alice, event.id, { tickets: 2 });

      expect((await cancel(bob, body.booking.id)).status).toBe(403);
      expect((await cancel(admin, body.booking.id)).status).toBe(403);
      expect(await seatsOf(event.id)).toBe(8);
      expect((await myBookings(alice))[0].status).toBe('confirmed');
    });

    it('cannot be cancelled twice and does not return seats twice', async () => {
      const event = await createEvent(ctx, admin, { seatsAvailable: 10 });
      const { body } = await book(alice, event.id, { tickets: 3 });
      await cancel(alice, body.booking.id);

      const again = await cancel(alice, body.booking.id);
      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe('ALREADY_CANCELLED');
      expect(await seatsOf(event.id)).toBe(10);
    });

    it('cannot be cancelled once the event has started', async () => {
      const event = await createEvent(ctx, admin, { date: new Date(TEST_NOW.getTime() + HOUR).toISOString(), seatsAvailable: 10 });
      const { body } = await book(alice, event.id, { tickets: 2 });
      ctx.clock.now = new Date(TEST_NOW.getTime() + HOUR);

      const res = await cancel(alice, body.booking.id);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_STARTED');
      expect((await myBookings(alice))[0].status).toBe('confirmed');
    });

    it('returns 404 for an unknown booking and 400 for a bad id', async () => {
      expect((await cancel(alice, 9999)).status).toBe(404);
      expect((await cancel(alice, 'abc')).status).toBe(400);
    });

    it('requires authentication', async () => {
      expect((await request(ctx.app).post('/api/bookings/1/cancel')).status).toBe(401);
    });
  });
});
