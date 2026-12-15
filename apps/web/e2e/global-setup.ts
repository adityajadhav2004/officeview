import { mkdirSync, writeFileSync } from 'node:fs';
import { API } from './helpers';

/** Log in once per role through the API and save the session (the login route is rate-limited to 10/min). */
export default async function globalSetup() {
  mkdirSync('e2e/.auth', { recursive: true });
  for (const who of ['ceo', 'sam'] as const) {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `${who}@officeview.dev`, password: 'password123' }),
    });
    if (!res.ok) throw new Error(`login ${who} failed: ${res.status}`);
    const t = (await res.json()) as { accessToken: string; refreshToken: string };
    const state = {
      cookies: [],
      origins: [
        {
          origin: 'http://localhost:5173',
          localStorage: [
            {
              name: 'officeview.tokens',
              value: JSON.stringify({ accessToken: t.accessToken, refreshToken: t.refreshToken }),
            },
          ],
        },
      ],
    };
    writeFileSync(`e2e/.auth/${who}.json`, JSON.stringify(state));
  }
}
