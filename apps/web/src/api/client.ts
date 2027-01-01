import createClient from 'openapi-fetch';
import type { paths } from './schema';

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

const TOKENS_KEY = 'officeview.tokens';
interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export const tokenStore = {
  get(): StoredTokens | null {
    const raw = localStorage.getItem(TOKENS_KEY);
    return raw ? (JSON.parse(raw) as StoredTokens) : null;
  },
  set(t: StoredTokens | null) {
    if (t) localStorage.setItem(TOKENS_KEY, JSON.stringify(t));
    else localStorage.removeItem(TOKENS_KEY);
  },
};

/** Called when a refresh fails: the auth store clears state and redirects to /login. */
let onAuthLost: () => void = () => undefined;
export const setOnAuthLost = (fn: () => void) => (onAuthLost = fn);

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  const t = tokenStore.get();
  if (!t) return false;
  const res = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: t.refreshToken }),
  });
  if (!res.ok) return false;
  const body = (await res.json()) as StoredTokens;
  tokenStore.set({ accessToken: body.accessToken, refreshToken: body.refreshToken });
  return true;
}

/** Adds the bearer token; on 401 refreshes once (shared across concurrent requests) and retries. */
async function authFetch(input: Request): Promise<Response> {
  const withAuth = (req: Request) => {
    const t = tokenStore.get();
    const r = req.clone();
    if (t) r.headers.set('Authorization', `Bearer ${t.accessToken}`);
    return fetch(r);
  };
  const res = await withAuth(input);
  // Only login/refresh themselves are exempt: /auth/me must refresh too (it runs on every page load).
  if (res.status !== 401 || /\/auth\/(login|refresh)$/.test(new URL(input.url).pathname))
    return res;
  refreshing ??= refresh().finally(() => (refreshing = null));
  if (await refreshing) return withAuth(input);
  tokenStore.set(null);
  onAuthLost();
  return res;
}

/** Typed client generated from the API's Swagger document (see src/api/schema.d.ts). */
export const api = createClient<paths>({ baseUrl: API_URL, fetch: authFetch });

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Unwraps an openapi-fetch result: returns data or throws ApiError with the server's message. */
export async function unwrap<T>(
  p: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await p;
  if (error !== undefined || !response.ok) {
    const m = (error as { message?: string | string[] } | undefined)?.message;
    throw new ApiError(
      response.status,
      Array.isArray(m) ? m.join(', ') : (m ?? response.statusText),
    );
  }
  return data as T;
}

export const PAGE_SIZE = 500;

/**
 * Loads every page of a list endpoint.
 * shortcut: holds all rows in memory; page in the UI once a list passes a few thousand.
 */
export async function fetchAll<T>(page: (offset: number) => Promise<T[]>): Promise<T[]> {
  const rows: T[] = [];
  let batch: T[];
  do {
    batch = await page(rows.length);
    rows.push(...batch);
  } while (batch.length === PAGE_SIZE);
  return rows;
}
