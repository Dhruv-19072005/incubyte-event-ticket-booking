import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import type { Express } from 'express';
import type { DatabaseSync as Database } from 'node:sqlite';
import { createApp } from '../src/app';
import { openDatabase } from '../src/db/database';
import { createUserRepository } from '../src/repositories/userRepository';

/** Everything a test needs: a fresh app, a real on-disk SQLite file and a movable clock. */
export interface TestContext {
  app: Express;
  db: Database;
  clock: { now: Date };
  cleanup: () => void;
}

/** "Now" for every test. Events are built relative to this moment. */
export const TEST_NOW = new Date('2026-12-12T10:00:00.000Z');

export function createTestContext(): TestContext {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tickets-test-'));
  const db = openDatabase(path.join(dir, 'test.db'));
  const clock = { now: new Date(TEST_NOW) };
  const app = createApp({ db, jwtSecret: 'test-secret', now: () => new Date(clock.now) });
  return {
    app,
    db,
    clock,
    cleanup: () => {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

let counter = 0;

/** Registers a normal user through the public API and returns its token. */
export async function registerUser(ctx: TestContext, overrides: Record<string, unknown> = {}) {
  counter += 1;
  const payload = {
    name: `User ${counter}`,
    email: `user${counter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(ctx.app).post('/api/auth/register').send(payload);
  return { token: res.body.token as string, user: res.body.user, password: payload.password, email: payload.email as string, res };
}

/** Admins cannot self-register, so insert one directly and log in through the API. */
export async function createAdminToken(ctx: TestContext): Promise<string> {
  counter += 1;
  const email = `admin${counter}@example.com`;
  createUserRepository(ctx.db).create({
    name: 'Admin',
    email,
    passwordHash: await bcrypt.hash('admin-password', 4),
    role: 'admin',
  });
  const res = await request(ctx.app).post('/api/auth/login').send({ email, password: 'admin-password' });
  return res.body.token as string;
}

/** A valid event payload one week after TEST_NOW; override any field. */
export function eventPayload(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return {
    code: `EVT-${counter}`,
    name: `Event ${counter}`,
    venue: 'Grand Hall',
    category: 'concert',
    date: new Date(TEST_NOW.getTime() + 7 * 24 * 3600 * 1000).toISOString(),
    price: 500,
    seatsAvailable: 100,
    ...overrides,
  };
}

export async function createEvent(ctx: TestContext, adminToken: string, overrides: Record<string, unknown> = {}) {
  const res = await request(ctx.app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(eventPayload(overrides));
  if (res.status !== 201) throw new Error(`createEvent failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.event as { id: number; code: string; seatsAvailable: number; price: number; date: string };
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
