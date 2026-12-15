import { expect, test } from '@playwright/test';

test.use({
  storageState: 'e2e/.auth/ceo.json',
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

test('mobile: 3D office in battery-saver tier, team sheet, tap opens profile with actions', async ({
  page,
}) => {
  await page.goto('/office?env=0');
  await expect(page.getByTestId('office-scene')).toBeVisible();
  await expect(page.getByTestId('quality-toggle')).toHaveText('LITE');
  await page.getByRole('button', { name: /Team · \d+/ }).click();
  await page.getByTestId('team-row-Sam Chen').click();
  const panel = page.getByTestId('employee-panel');
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId('workload')).toBeVisible();
  await expect(panel.getByTestId('action-assign')).toBeVisible();
});
