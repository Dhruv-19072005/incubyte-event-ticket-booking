import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { auth, createAdminToken, createEvent, createTestContext, registerUser, TEST_NOW, type TestContext } from './helpers';

const DAY = 24 * 3600 * 1000;
const inDays = (n: number) => new Date(TEST_NOW.getTime() + n * DAY).toISOString();

describe('GET /api/events/search', () => {
  let ctx: TestContext;
  let admin: string;
  let user: string;

  const search = async (query: Record<string, string>) => {
    const res = await request(ctx.app).get('/api/events/search').query(query).set(auth(user));
    return { res, names: (res.body.events ?? []).map((e: { name: string }) => e.name) as string[] };
  };

  beforeEach(async () => {
    ctx = createTestContext();
    admin = await createAdminToken(ctx);
    user = (await registerUser(ctx)).token;
    await createEvent(ctx, admin, { name: 'Arijit Singh Live', venue: 'Narendra Modi Stadium', category: 'concert', price: 1500, date: inDays(10) });
    await createEvent(ctx, admin, { name: 'Tech Summit 2027', venue: 'Convention Centre', category: 'conference', price: 5000, date: inDays(20) });
    await createEvent(ctx, admin, { name: 'IPL Final Screening', venue: 'Narendra Modi Stadium', category: 'sports', price: 300, date: inDays(30) });
    await createEvent(ctx, admin, { name: 'Hamlet', venue: 'Town Theatre', category: 'theatre', price: 800, date: inDays(40) });
  });
  afterEach(() => ctx.cleanup());

  it('requires authentication', async () => {
    expect((await request(ctx.app).get('/api/events/search')).status).toBe(401);
  });

  it('returns all upcoming events when no filter is given', async () => {
    const { names } = await search({});
    expect(names).toHaveLength(4);
  });

  it('searches by name, case-insensitive and partial', async () => {
    expect((await search({ name: 'summit' })).names).toEqual(['Tech Summit 2027']);
    expect((await search({ name: 'LIVE' })).names).toEqual(['Arijit Singh Live']);
  });

  it('searches by venue (partial)', async () => {
    expect((await search({ venue: 'modi' })).names).toEqual(['Arijit Singh Live', 'IPL Final Screening']);
  });

  it('filters by category', async () => {
    expect((await search({ category: 'theatre' })).names).toEqual(['Hamlet']);
  });

  it('filters by price range (inclusive)', async () => {
    expect((await search({ minPrice: '800', maxPrice: '1500' })).names).toEqual(['Arijit Singh Live', 'Hamlet']);
    expect((await search({ maxPrice: '300' })).names).toEqual(['IPL Final Screening']);
    expect((await search({ minPrice: '5000' })).names).toEqual(['Tech Summit 2027']);
  });

  it('filters by date range (inclusive)', async () => {
    const { names } = await search({ dateFrom: inDays(15), dateTo: inDays(35) });
    expect(names).toEqual(['Tech Summit 2027', 'IPL Final Screening']);
  });

  it('treats a plain date as the whole day', async () => {
    const day = inDays(20).slice(0, 10);
    expect((await search({ dateFrom: day, dateTo: day })).names).toEqual(['Tech Summit 2027']);
  });

  it('combines filters with AND', async () => {
    expect((await search({ venue: 'modi', maxPrice: '1000' })).names).toEqual(['IPL Final Screening']);
    expect((await search({ category: 'concert', maxPrice: '100' })).names).toEqual([]);
  });

  it('treats % and _ in the query literally', async () => {
    expect((await search({ name: '%' })).names).toEqual([]);
  });

  it('never returns past events', async () => {
    ctx.clock.now = new Date(TEST_NOW.getTime() + 25 * DAY);
    expect((await search({})).names).toEqual(['IPL Final Screening', 'Hamlet']);
  });

  it('ignores blank filter values sent by a form', async () => {
    expect((await search({ name: '', minPrice: '', category: '' })).names).toHaveLength(4);
  });

  it.each([
    ['unknown category', { category: 'rave' }],
    ['non-numeric price', { minPrice: 'cheap' }],
    ['negative price', { minPrice: '-5' }],
    ['min above max price', { minPrice: '900', maxPrice: '100' }],
    ['invalid date', { dateFrom: 'tomorrow' }],
    ['dateFrom after dateTo', { dateFrom: inDays(30), dateTo: inDays(10) }],
  ])('rejects %s with 400', async (_label, query) => {
    const { res } = await search(query);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('is not shadowed by GET /:id', async () => {
    const { res } = await search({ name: 'hamlet' });
    expect(res.status).toBe(200);
  });
});

describe('GET /api/events/categories', () => {
  it('lists the allowed categories', async () => {
    const ctx = createTestContext();
    const { token } = await registerUser(ctx);
    const res = await request(ctx.app).get('/api/events/categories').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.categories).toEqual(expect.arrayContaining(['concert', 'conference', 'sports', 'theatre']));
    ctx.cleanup();
  });
});
