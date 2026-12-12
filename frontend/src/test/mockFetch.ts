import { vi } from 'vitest';

type Handler = (body: any) => { status?: number; body?: unknown };

/**
 * Replaces window.fetch with an in-memory fake API, keyed by "METHOD /path".
 * Tests then exercise the real API client (including its error mapping) instead of a mocked module.
 */
export function mockApi(handlers: Record<string, Handler>) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`;
    const handler = handlers[key];
    if (!handler) throw new Error(`Unhandled request in test: ${key}`);
    const { status = 200, body = {} } = handler(init?.body ? JSON.parse(String(init.body)) : undefined);
    return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

export const apiError = (status: number, code: string, message: string) => ({ status, body: { error: { code, message } } });
