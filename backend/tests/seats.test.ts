import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { auth, createAdminToken, createEvent, createTestContext, registerUser, TEST_NOW, type TestContext } from './helpers';

describe('POST /api/events/:id/add-seats', () => {
  let ctx: TestContext;
  let admin: string;
  let user: string;

  beforeEach(async () => {
    ctx = createTestContext();
    admin = await createAdminToken(ctx);
    user = (await registerUser(ctx)).token;
  });
  afterEach(() => ctx.cleanup());

  const addSeats = (token: string, id: number | string, body: unknown) =>
    request(ctx.app).post(`/api/events/${id}/add-seats`).set(auth(token)).send(body as object);

  it('lets an admin add seats and returns the updated event', async () => {
    const event = await createEvent(ctx, admin, { seatsAvailable: 10 });
    const res = await addSeats(admin, event.id, { seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.event.seatsAvailable).toBe(60);

    const fetched = await request(ctx.app).get(`/api/events/${event.id}`).set(auth(user));
    expect(fetched.body.event.seatsAvailable).toBe(60);
  });

  it('can re-open a sold-out event', async () => {
    const event = await createEvent(ctx, admin, { seatsAvailable: 0 });
    const res = await addSeats(admin, event.id, { seats: 5 });
    expect(res.body.event.seatsAvailable).toBe(5);
  });

  it('forbids non-admin users and requires a token', async () => {
    const event = await createEvent(ctx, admin, { seatsAvailable: 10 });
    expect((await addSeats(user, event.id, { seats: 5 })).status).toBe(403);
    expect((await request(ctx.app).post(`/api/events/${event.id}/add-seats`).send({ seats: 5 })).status).toBe(401);
  });

  it.each([
    ['zero', { seats: 0 }],
    ['negative', { seats: -5 }],
    ['fractional', { seats: 2.5 }],
    ['a string', { seats: 'ten' }],
    ['missing', {}],
  ])('rejects %s seats and leaves the count unchanged', async (_label, body) => {
    const event = await createEvent(ctx, admin, { seatsAvailable: 10 });
    const res = await addSeats(admin, event.id, body);
    expect(res.status).toBe(400);
    const fetched = await request(ctx.app).get(`/api/events/${event.id}`).set(auth(user));
    expect(fetched.body.event.seatsAvailable).toBe(10);
  });

  it('returns 404 for an unknown event', async () => {
    expect((await addSeats(admin, 9999, { seats: 5 })).status).toBe(404);
  });

  it('refuses to add seats to an event that has already started', async () => {
    const event = await createEvent(ctx, admin, { date: new Date(TEST_NOW.getTime() + 3600_000).toISOString() });
    ctx.clock.now = new Date(TEST_NOW.getTime() + 2 * 3600_000);
    const res = await addSeats(admin, event.id, { seats: 5 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');
  });
});
