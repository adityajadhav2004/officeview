import { expect, test } from '@playwright/test';

test.use({ storageState: 'e2e/.auth/ceo.json' });

test.describe('CEO in the 3D office', () => {
  test.beforeEach(async ({ page }) => {
    // UI behaviour, not rendering: battery-saver tier, generated office (fast in headless software GL).
    await page.goto('/office?env=0&quality=low');
    await expect(page.getByTestId('kpi-card')).toHaveCount(4);
  });

  test('select an employee opens the panel and the timeline', async ({ page }) => {
    await page.getByTestId('team-row-Sam Chen').click();
    const panel = page.getByTestId('employee-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByText('Sam Chen').first()).toBeVisible();
    await expect(panel.getByTestId('metric-tile')).toHaveCount(6);
    await expect(page.getByTestId('deal-timeline')).toContainText('Sam Chen');
  });

  test("profile actions: assign a task and jump to the person's deals", async ({ page }) => {
    await page.getByTestId('team-row-Tom Becker').click();
    const panel = page.getByTestId('employee-panel');
    await expect(panel.getByTestId('workload')).toBeVisible();
    await panel.getByTestId('action-assign').click();
    await page.getByRole('textbox', { name: 'Task' }).fill('E2E: call back Metro Foods');
    await page.getByRole('button', { name: 'Assign task' }).click();
    await expect(page.getByText('Task assigned')).toBeVisible();
    await panel.getByTestId('action-deals').click();
    await expect(page).toHaveURL(/\/crm\/deals\?owner=/);
    await expect(page.getByTestId('column-WON')).toBeVisible();
  });

  test('keyboard selects employees without the mouse', async ({ page }) => {
    await page.getByTestId('office-scene').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('employee-panel')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('changing the range refetches KPIs within a second', async ({ page }) => {
    const revenue = page.getByTestId('kpi-card').first();
    const before = await revenue.innerText();
    const resp = page.waitForResponse((r) => r.url().includes('/office?') && r.status() === 200);
    await page.getByLabel('Last 1Y').click();
    const r = await resp;
    await expect(revenue).not.toHaveText(before);
    // Server + network time for the refetch. (Wall-clock UI time is not asserted here: headless CI
    // renders WebGL in software at ~5 fps, which says nothing about a real GPU.)
    const t = r.request().timing();
    console.log('[range] /office round trip ms:', Math.round(t.responseEnd));
    expect(t.responseEnd).toBeLessThan(1000);
  });

  test('edit standards re-scores everyone', async ({ page }) => {
    const avg = page.getByTestId('kpi-card').nth(2);
    const before = await avg.innerText();
    await page.getByTestId('open-standards').click();
    const sheet = page.getByTestId('standards-sheet');
    await sheet.getByRole('slider').first().focus();
    await page.keyboard.press('End'); // max revenue target -> scores drop
    await sheet.getByTestId('save-standards').click();
    await expect(avg).not.toHaveText(before);
    // restore
    await page.getByTestId('open-standards').click();
    await sheet.getByRole('slider').first().focus();
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowLeft');
    await sheet.getByTestId('save-standards').click();
  });

  test('run AI analysis shows a schema-shaped result that cites numbers', async ({ page }) => {
    await page.getByTestId('team-row-Priya Nair').click();
    await page.getByTestId('employee-panel').getByRole('tab', { name: 'AI' }).click();
    await page.getByTestId('analyse-button').click();
    const result = page.getByTestId('analysis-result');
    await expect(result).toBeVisible({ timeout: 30_000 });
    await expect(result).toContainText(/On standard|Close to standard|Below standard/);
    await expect(result).toContainText(/\d/);
  });
});
