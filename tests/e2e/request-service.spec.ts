import { expect, test, type Page } from '@playwright/test';

/** A new number for every test, so runs never collide with earlier data. */
const randomMobileNumber = () =>
  `9${Math.floor(Math.random() * 1e9)
    .toString()
    .padStart(9, '0')}`;

async function fillForm(page: Page, mobileNumber: string, service: string) {
  await page.getByLabel('Customer name').fill('Asha Rao');
  await page.getByLabel('Mobile number').fill(mobileNumber);
  await page.getByLabel('City').fill('Pune');
  await page.getByLabel('Service type').selectOption(service);
  await page.getByLabel('Description of the requirement').fill('Two rooms to pack and move.');
}

const submit = (page: Page) => page.getByRole('button', { name: 'Submit' }).click();

test('the form opens with no service selected @smoke', async ({ page }) => {
  await page.goto('/request-service');

  await expect(page.getByLabel('Service type')).toHaveValue('');
  await expect(page.getByLabel('Service type').getByRole('option')).toHaveText([
    'Choose a service',
    'Service 1',
    'Service 2',
    'Service 3',
  ]);
});

test('a customer can enquire once per service', async ({ page }) => {
  const mobileNumber = randomMobileNumber();
  await page.goto('/request-service');

  await fillForm(page, mobileNumber, 'Service 1');
  await submit(page);
  await expect(page.getByText('Your enquiry has been received.')).toBeVisible();
  await expect(page.getByLabel('Mobile number')).toHaveValue('');

  await fillForm(page, mobileNumber, 'Service 2');
  await submit(page);
  await expect(page.getByText('Your enquiry has been received.')).toBeVisible();

  await fillForm(page, `+91 ${mobileNumber}`, 'Service 1');
  await submit(page);
  await expect(page.getByText('has already been used')).toBeVisible();
  await expect(page.getByLabel('City')).toHaveValue('Pune');
});

test('an incomplete form shows what to fix', async ({ page }) => {
  await page.goto('/request-service');
  await page.getByLabel('Mobile number').fill('12345');
  await submit(page);

  await expect(page.getByText('Enter your name.')).toBeVisible();
  await expect(page.getByText('Enter a valid 10-digit mobile number.')).toBeVisible();
  await expect(page.getByLabel('Service type')).toHaveAccessibleDescription('Choose a service.');
});

test('the API validates requests that skip the form', async ({ request }) => {
  const invalid = await request.post('/api/enquiries', { data: { city: 'Pune' } });
  expect(invalid.status()).toBe(400);
  expect((await invalid.json()).fieldErrors).toHaveProperty('mobileNumber');

  const malformed = await request.post('/api/enquiries', {
    headers: { 'Content-Type': 'application/json' },
    data: Buffer.from('{not json'),
  });
  expect(malformed.status()).toBe(400);
});

test('simultaneous duplicates save one enquiry', async ({ request }) => {
  const data = {
    customerName: 'Asha Rao',
    mobileNumber: randomMobileNumber(),
    city: 'Pune',
    serviceId: 3,
    description: 'Two rooms to pack and move.',
  };
  const responses = await Promise.all(
    Array.from({ length: 10 }, () => request.post('/api/enquiries', { data })),
  );

  const statuses = responses.map((response) => response.status()).sort();
  expect(statuses).toEqual([201, ...Array<number>(9).fill(409)]);
});
