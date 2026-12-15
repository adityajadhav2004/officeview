import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { accessToken, API, login } from './helpers';

test("EMPLOYEE cannot open another person's analysis or metrics (403) and is kept out of /office", async ({
  page,
  request,
}) => {
  // Find Priya's id with the CEO session saved by global-setup.
  const ceo = JSON.parse(readFileSync('e2e/.auth/ceo.json', 'utf8')).origins[0].localStorage[0]
    .value;
  const office = await (
    await request.get(`${API}/office`, {
      headers: { Authorization: `Bearer ${JSON.parse(ceo).accessToken}` },
    })
  ).json();
  const priya = office.employees.find((e: { name: string }) => e.name === 'Priya Nair').id;

  await login(page, 'sam');
  const token = await accessToken(page);
  const headers = { Authorization: `Bearer ${token}` };
  expect(
    (
      await request.post(`${API}/employees/${priya}/analysis`, {
        headers,
        data: { from: '2026-06-01', to: '2026-12-01' },
      })
    ).status(),
  ).toBe(403);
  expect((await request.get(`${API}/employees/${priya}/metrics`, { headers })).status()).toBe(403);

  await page.goto('/office');
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByRole('heading', { name: 'My dashboard' })).toBeVisible();
});
