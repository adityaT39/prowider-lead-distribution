import { expect, test } from '@playwright/test';

test('the health check reads the seeded database @smoke', async ({ request }) => {
  const response = await request.get('/api/health');

  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: 'ok', services: 3, providers: 8 });
});

test('the home page lists all eight providers @smoke', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Prowider' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Provider \d/ })).toHaveCount(8);
});
