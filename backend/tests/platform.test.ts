import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { loadConfig } from '../src/config';
import { createTestContext, type TestContext } from './helpers';

describe('Platform behaviour', () => {
  let ctx: TestContext;
  beforeEach(() => {
    ctx = createTestContext();
  });
  afterEach(() => ctx.cleanup());

  it('answers the health check without authentication', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(ctx.app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns a clear 400 for malformed JSON bodies', async () => {
    const res = await request(ctx.app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('does not leak internals on unexpected errors', async () => {
    ctx.db.exec('DROP TABLE users');
    const res = await request(ctx.app).post('/api/auth/login').send({ email: 'a@b.co', password: 'password123' });
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toMatch(/sqlite|no such table/i);
  });
});

describe('loadConfig', () => {
  it('uses sensible defaults in development', () => {
    const cfg = loadConfig({});
    expect(cfg.port).toBe(4000);
    expect(cfg.databasePath).toMatch(/tickets\.db$/);
  });

  it('refuses to start in production without a JWT secret', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
  });

  it('reads overrides from the environment', () => {
    const cfg = loadConfig({ PORT: '8080', JWT_SECRET: 's', DATABASE_PATH: '/tmp/x.db', CORS_ORIGIN: 'https://app.example' });
    expect(cfg).toMatchObject({ port: 8080, jwtSecret: 's', databasePath: '/tmp/x.db', corsOrigin: 'https://app.example' });
  });
});
