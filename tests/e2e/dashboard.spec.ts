import { expect, test, type Page } from '@playwright/test';
import { randomMobileNumber } from './random-mobile-number';

const provider = (page: Page, name: string) => page.getByRole('region', { name });

test('the dashboard shows eight providers @smoke', async ({ page }) => {
  await page.goto('/dashboard');

  await expect(page.getByRole('region')).toHaveCount(8);
  await expect(provider(page, 'Provider 1')).toContainText('Service 1, Service 3');
  await expect(provider(page, 'Provider 8')).toContainText('Remaining quota');
});

test('a new lead appears without a refresh', async ({ page, request }) => {
  const mobileNumber = randomMobileNumber();
  await page.goto('/dashboard');
  await page.getByLabel('Search leads').fill(mobileNumber);
  await expect(page.getByText('No leads match your search.')).toHaveCount(8);

  const response = await request.post('/api/enquiries', {
    data: {
      customerName: 'Live Update',
      mobileNumber,
      city: 'Pune',
      serviceId: 1,
      description: 'Two rooms to pack and move.',
    },
  });
  expect(await response.json()).toMatchObject({ status: 'ALLOCATED' });

  await expect(page.getByRole('cell', { name: mobileNumber })).toHaveCount(3, { timeout: 5_000 });
  await expect(
    provider(page, 'Provider 1').getByRole('cell', { name: mobileNumber }),
  ).toBeVisible();

  await page.getByLabel('Service').selectOption('Service 2');
  await expect(page.getByText('No leads match your search.')).toHaveCount(8);
});

test('the dashboard says when it loses its connection, and recovers', async ({ page }) => {
  await page.goto('/dashboard');
  await page.route('**/api/dashboard*', (route) => route.abort());
  await expect(page.getByText('Connection lost.')).toBeVisible();

  await page.unroute('**/api/dashboard*');
  await expect(page.getByText('Updates automatically')).toBeVisible();
});
