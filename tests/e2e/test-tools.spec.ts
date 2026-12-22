import { expect, test, type Page } from '@playwright/test';

const password = process.env.TEST_TOOLS_PASSWORD ?? 'local-password';

async function signIn(page: Page) {
  await page.goto('/test-tools');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Open the test tools' }).click();
  await expect(page.getByRole('region', { name: 'Provider quotas' })).toBeVisible();
}

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const result = (page: Page) => page.getByRole('status', { name: 'Result' });

test('the test tools ask for a password @smoke', async ({ page }) => {
  await page.goto('/test-tools');

  await expect(page.getByLabel('Password')).toBeVisible();
  await expect(page.getByRole('button', { name: /payment|lead/i })).toHaveCount(0);

  await page.getByLabel('Password').fill('not the password');
  await press(page, 'Open the test tools');
  await expect(page.getByText('This password is not correct.')).toBeVisible();
});

test('payments work from the panel', async ({ page }) => {
  await signIn(page);
  await page.getByRole('combobox', { name: 'Provider' }).selectOption('Provider 6');

  await press(page, 'Test an invalid webhook signature');
  await expect(result(page)).toContainText('Webhook answered 401');
  await press(page, 'Simulate failed payment');
  await expect(result(page)).toContainText('Passed: Failed payment');
  await press(page, 'Trigger duplicate webhook events');
  await expect(result(page)).toContainText('Webhook answered 409');
  await press(page, 'Simulate successful payment');
  await expect(result(page)).toContainText('After: subscription active, 10 of 10 leads remaining');

  await expect(page.getByRole('row', { name: 'Provider 6 10 10 Yes Active' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Provider' })).toHaveValue('6');
});

test('failed notifications can be retried from the panel', async ({ page }) => {
  await signIn(page);
  await page.getByLabel('Service').selectOption('Service 2');

  await press(page, 'Make emails fail');
  await expect(result(page)).toContainText('The mail server is down');
  await press(page, 'Generate a test lead');
  await expect(result(page)).toContainText('1 allocated, 0 pending, 0 errors');
  await expect(result(page)).toContainText('Service 2: Provider 5');
  await expect(page.getByRole('cell', { name: 'The mail server is not available.' })).toHaveCount(
    3,
  );

  await press(page, 'Make emails work again');
  await expect(result(page)).toContainText('The mail server works again');
  await press(page, 'Retry failed notifications');
  await expect(result(page)).toContainText('3 sent, 0 failed');
  await expect(page.getByRole('heading', { name: 'Unsent notifications (0)' })).toBeVisible();
});

test('simultaneous leads and pending leads work from the panel', async ({ page }) => {
  await signIn(page);
  await page.getByLabel('Service').selectOption('Service 1');

  await press(page, 'Generate 10 leads simultaneously');
  await expect(result(page)).toContainText('0 errors');
  await press(page, 'Generate 20 leads simultaneously');
  await expect(result(page)).toContainText('0 errors');
  await expect(result(page)).toContainText('Provider 1 has used its monthly quota');

  await page.getByRole('combobox', { name: 'Provider' }).selectOption('Provider 1');
  await press(page, 'Simulate successful payment');
  await expect(result(page)).toContainText('Passed: Successful payment');
  await press(page, 'Retry pending allocations');
  await expect(result(page)).toContainText('Passed: Pending leads retried');
});
