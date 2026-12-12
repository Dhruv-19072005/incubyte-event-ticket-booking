import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { auth, createAdminToken, createEvent, createTestContext, eventPayload, registerUser, TEST_NOW, type TestContext } from './helpers';

const HOUR = 3600 * 1000;

describe('Events API', () => {
  let ctx: TestContext;
  let admin: string;
  let user: string;

  beforeEach(async () => {
    ctx = createTestContext();
    admin = await createAdminToken(ctx);
    user = (await registerUser(ctx)).token;
  });
  afterEach(() => ctx.cleanup());

  describe('POST /api/events', () => {
    it('lets an admin create an event', async () => {
      const payload = eventPayload({ code: 'ROCK-01', name: 'Rock Night', price: 799.5, seatsAvailable: 250 });
      const res = await request(ctx.app).post('/api/events').set(auth(admin)).send(payload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        code: 'ROCK-01',
        name: 'Rock Night',
        venue: payload.venue,
        category: 'concert',
        price: 799.5,
        seatsAvailable: 250,
      });
      expect(res.body.event.id).toEqual(expect.any(Number));
      expect(new Date(res.body.event.date).toISOString()).toBe(payload.date);
    });

    it('requires authentication', async () => {
      const res = await request(ctx.app).post('/api/events').send(eventPayload());
      expect(res.status).toBe(401);
    });

    it('forbids non-admin users', async () => {
      const res = await request(ctx.app).post('/api/events').set(auth(user)).send(eventPayload());
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects a duplicate event code with a clear error, case-insensitively', async () => {
      await createEvent(ctx, admin, { code: 'DUP-1' });
      const res = await request(ctx.app).post('/api/events').set(auth(admin)).send(eventPayload({ code: 'dup-1' }));
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
      expect(res.body.error.message).toMatch(/code/i);
    });

    it.each([
      ['missing name', { name: undefined }],
      ['blank venue', { venue: '  ' }],
      ['unknown category', { category: 'rave' }],
      ['negative price', { price: -1 }],
      ['price with more than 2 decimals', { price: 10.999 }],
      ['fractional seats', { seatsAvailable: 10.5 }],
      ['negative seats', { seatsAvailable: -3 }],
      ['invalid date', { date: 'next friday' }],
    ])('rejects %s', async (_label, override) => {
      const res = await request(ctx.app).post('/api/events').set(auth(admin)).send(eventPayload(override));
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects an event that starts in the past', async () => {
      const date = new Date(TEST_NOW.getTime() - HOUR).toISOString();
      const res = await request(ctx.app).post('/api/events').set(auth(admin)).send(eventPayload({ date }));
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('EVENT_IN_PAST');
    });

    it('accepts 0 seats (an event that starts sold out)', async () => {
      const res = await request(ctx.app).post('/api/events').set(auth(admin)).send(eventPayload({ seatsAvailable: 0 }));
      expect(res.status).toBe(201);
    });
  });

  describe('GET /api/events', () => {
    it('requires authentication', async () => {
      expect((await request(ctx.app).get('/api/events')).status).toBe(401);
    });

    it('lists upcoming events ordered by date', async () => {
      const later = await createEvent(ctx, admin, { date: new Date(TEST_NOW.getTime() + 48 * HOUR).toISOString() });
      const sooner = await createEvent(ctx, admin, { date: new Date(TEST_NOW.getTime() + 24 * HOUR).toISOString() });

      const res = await request(ctx.app).get('/api/events').set(auth(user));
      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { id: number }) => e.id)).toEqual([sooner.id, later.id]);
    });

    it('hides events whose date and time have passed', async () => {
      const past = await createEvent(ctx, admin, { date: new Date(TEST_NOW.getTime() + 2 * HOUR).toISOString() });
      const future = await createEvent(ctx, admin);
      ctx.clock.now = new Date(TEST_NOW.getTime() + 3 * HOUR);

      const res = await request(ctx.app).get('/api/events').set(auth(user));
      const ids = res.body.events.map((e: { id: number }) => e.id);
      expect(ids).toContain(future.id);
      expect(ids).not.toContain(past.id);
    });

    it('returns an empty list when there are no events', async () => {
      const res = await request(ctx.app).get('/api/events').set(auth(user));
      expect(res.body.events).toEqual([]);
    });
  });

  describe('GET /api/events/:id', () => {
    it('returns one event', async () => {
      const event = await createEvent(ctx, admin);
      const res = await request(ctx.app).get(`/api/events/${event.id}`).set(auth(user));
      expect(res.status).toBe(200);
      expect(res.body.event.id).toBe(event.id);
    });

    it('returns 404 for an unknown id and 400 for a non-numeric id', async () => {
      expect((await request(ctx.app).get('/api/events/9999').set(auth(user))).status).toBe(404);
      expect((await request(ctx.app).get('/api/events/abc').set(auth(user))).status).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('lets an admin update event details', async () => {
      const event = await createEvent(ctx, admin);
      const res = await request(ctx.app)
        .put(`/api/events/${event.id}`)
        .set(auth(admin))
        .send({ name: 'Renamed', venue: 'New Arena', price: 999, category: 'sports' });
      expect(res.status).toBe(200);
      expect(res.body.event).toMatchObject({ id: event.id, name: 'Renamed', venue: 'New Arena', price: 999, category: 'sports' });
      expect(res.body.event.code).toBe(event.code);
    });

    it('forbids non-admin users', async () => {
      const event = await createEvent(ctx, admin);
      const res = await request(ctx.app).put(`/api/events/${event.id}`).set(auth(user)).send({ name: 'Hacked' });
      expect(res.status).toBe(403);
    });

    it('returns 404 for an unknown event', async () => {
      const res = await request(ctx.app).put('/api/events/9999').set(auth(admin)).send({ name: 'x' });
      expect(res.status).toBe(404);
    });

    it('rejects changing the code to one used by another event', async () => {
      await createEvent(ctx, admin, { code: 'TAKEN' });
      const other = await createEvent(ctx, admin, { code: 'OTHER' });
      const res = await request(ctx.app).put(`/api/events/${other.id}`).set(auth(admin)).send({ code: 'taken' });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
    });

    it('allows re-sending the event’s own code', async () => {
      const event = await createEvent(ctx, admin, { code: 'SAME' });
      const res = await request(ctx.app).put(`/api/events/${event.id}`).set(auth(admin)).send({ code: 'SAME', name: 'Still fine' });
      expect(res.status).toBe(200);
    });

    it('does not let PUT change seats (use add-seats instead)', async () => {
      const event = await createEvent(ctx, admin);
      const res = await request(ctx.app).put(`/api/events/${event.id}`).set(auth(admin)).send({ seatsAvailable: 5000 });
      expect(res.status).toBe(400);
    });

    it('rejects invalid values', async () => {
      const event = await createEvent(ctx, admin);
      const res = await request(ctx.app).put(`/api/events/${event.id}`).set(auth(admin)).send({ price: -5 });
      expect(res.status).toBe(400);
    });

    it('rejects moving an event into the past', async () => {
      const event = await createEvent(ctx, admin);
      const date = new Date(TEST_NOW.getTime() - HOUR).toISOString();
      const res = await request(ctx.app).put(`/api/events/${event.id}`).set(auth(admin)).send({ date });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('EVENT_IN_PAST');
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('lets an admin delete an event', async () => {
      const event = await createEvent(ctx, admin);
      const del = await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(admin));
      expect(del.status).toBe(204);
      expect((await request(ctx.app).get(`/api/events/${event.id}`).set(auth(user))).status).toBe(404);
      const list = await request(ctx.app).get('/api/events').set(auth(user));
      expect(list.body.events).toEqual([]);
    });

    it('forbids non-admin users and keeps the event', async () => {
      const event = await createEvent(ctx, admin);
      expect((await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(user))).status).toBe(403);
      expect((await request(ctx.app).get(`/api/events/${event.id}`).set(auth(user))).status).toBe(200);
    });

    it('returns 404 when deleting an unknown or already-deleted event', async () => {
      const event = await createEvent(ctx, admin);
      await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(admin));
      expect((await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(admin))).status).toBe(404);
    });

    it('frees the event code for reuse', async () => {
      const event = await createEvent(ctx, admin, { code: 'REUSE' });
      await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(admin));
      const res = await request(ctx.app).post('/api/events').set(auth(admin)).send(eventPayload({ code: 'REUSE' }));
      expect(res.status).toBe(201);
    });
  });
});
