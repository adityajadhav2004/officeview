import { expect, test } from '@playwright/test';

test.use({ storageState: 'e2e/.auth/ceo.json' });

/** The optimized environment loads, people take its desks. */
test('office environment loads and the team is selectable', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/office?quality=low');
  await page.getByTestId('team-row-Sam Chen').click();
  await expect(page.getByTestId('employee-panel')).toBeVisible({ timeout: 30_000 });
});
