import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { auth, createTestContext, registerUser, type TestContext } from './helpers';

describe('Auth API', () => {
  let ctx: TestContext;
  beforeEach(() => {
    ctx = createTestContext();
  });
  afterEach(() => ctx.cleanup());

  describe('POST /api/auth/register', () => {
    it('creates a user and returns a token, never the password', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/register')
        .send({ name: 'Asha Patel', email: 'asha@example.com', password: 'secret-pass' });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({ name: 'Asha Patel', email: 'asha@example.com', role: 'user' });
      expect(JSON.stringify(res.body)).not.toContain('secret-pass');
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('stores a hash, not the plain password', async () => {
      await registerUser(ctx, { email: 'hash@example.com', password: 'plain-text-pw' });
      const row = ctx.db.prepare('SELECT password_hash FROM users WHERE email = ?').get('hash@example.com') as {
        password_hash: string;
      };
      expect(row.password_hash).not.toBe('plain-text-pw');
      expect(row.password_hash.startsWith('$2')).toBe(true);
    });

    it('ignores a role sent by the client (no self-promotion to admin)', async () => {
      const { user } = await registerUser(ctx, { role: 'admin' });
      expect(user.role).toBe('user');
    });

    it('rejects a duplicate email, case-insensitively', async () => {
      await registerUser(ctx, { email: 'dup@example.com' });
      const res = await request(ctx.app)
        .post('/api/auth/register')
        .send({ name: 'Other', email: 'DUP@example.com', password: 'password123' });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_TAKEN');
    });

    it.each([
      ['missing name', { email: 'a@b.co', password: 'password123' }],
      ['invalid email', { name: 'A', email: 'not-an-email', password: 'password123' }],
      ['short password', { name: 'A', email: 'a@b.co', password: 'short' }],
    ])('rejects %s with 400', async (_label, body) => {
      const res = await request(ctx.app).post('/api/auth/register').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns a token for valid credentials', async () => {
      const { email, password } = await registerUser(ctx);
      const res = await request(ctx.app).post('/api/auth/login').send({ email, password });
      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user.email).toBe(email);
    });

    it('accepts the email in a different case', async () => {
      const { email, password } = await registerUser(ctx, { email: 'case@example.com' });
      const res = await request(ctx.app).post('/api/auth/login').send({ email: email.toUpperCase(), password });
      expect(res.status).toBe(200);
    });

    it('gives the same 401 for a wrong password and an unknown email', async () => {
      const { email } = await registerUser(ctx);
      const wrongPw = await request(ctx.app).post('/api/auth/login').send({ email, password: 'wrong-password' });
      const unknown = await request(ctx.app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'password123' });
      expect(wrongPw.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect(wrongPw.body.error.message).toBe(unknown.body.error.message);
    });

    it('rejects a body with missing fields', async () => {
      const res = await request(ctx.app).post('/api/auth/login').send({ email: 'a@b.co' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns the logged-in user', async () => {
      const { token, email } = await registerUser(ctx);
      const res = await request(ctx.app).get('/api/auth/me').set(auth(token));
      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe(email);
    });

    it('returns 401 without a token', async () => {
      const res = await request(ctx.app).get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('returns 401 for a malformed or tampered token', async () => {
      const { token } = await registerUser(ctx);
      const bad = await request(ctx.app).get('/api/auth/me').set(auth('not.a.token'));
      const tampered = await request(ctx.app).get('/api/auth/me').set(auth(token.slice(0, -2) + 'xx'));
      expect(bad.status).toBe(401);
      expect(tampered.status).toBe(401);
    });
  });
});
