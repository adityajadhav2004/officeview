import { expect, test } from '@playwright/test';

/** Logs frame time and draw calls with 50 employees. Draw calls are deterministic; fps depends on the GPU (headless CI uses software GL). */
test.use({ storageState: 'e2e/.auth/ceo.json' });

test('performance: 50 employees stay under 150 draw calls', async ({ page }) => {
  await page.goto('/office?perf=50');
  await expect(page.getByTestId('perf-hud')).toBeVisible();
  await page.waitForFunction(
    () =>
      (globalThis as { __officePerf?: { employees: number; drawCalls: number } }).__officePerf
        ?.employees === 50,
    undefined,
    { timeout: 30_000 },
  );
  await page.waitForTimeout(3000);
  const stats = await page.evaluate(() => ({
    ...(globalThis as unknown as { __officePerf: Record<string, number> }).__officePerf,
  }));
  console.log('[perf]', JSON.stringify(stats));
  expect(stats.employees).toBe(50);
  expect(stats.drawCalls).toBeGreaterThan(0);
  expect(stats.drawCalls).toBeLessThan(150);
});
