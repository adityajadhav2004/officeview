import { expect, type Page } from '@playwright/test';

export const API = 'http://localhost:3000';

export async function login(page: Page, who: 'ceo' | 'maya' | 'sam') {
  await page.goto('/login');
  await page.getByLabel('Email').fill(`${who}@officeview.dev`);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(who === 'sam' ? /\/me$/ : /\/office$/);
}

export async function accessToken(page: Page): Promise<string> {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem('officeview.tokens') ?? '{}').accessToken as string,
  );
}
