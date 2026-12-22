import { afterAll, beforeEach, expect, it, vi } from 'vitest';
import { generateLeads } from '@/server/test-tools/generate-leads';
import { simulatePayment } from '@/server/test-tools/simulate-payment';
import { createTestDb, resetDatabase } from './test-database';

const db = createTestDb();
vi.mock('@/lib/db', () => ({ getDb: () => db }));

beforeEach(async () => {
  vi.stubEnv('PAYMENT_WEBHOOK_SECRET', 'integration-test-webhook-secret-0123456789');
  await resetDatabase(db);
});
afterAll(() => db.$disconnect());

const provider1 = () => db.provider.findUniqueOrThrow({ where: { id: 1 } });

it('generates 20 leads and reports each one', async () => {
  const result = await generateLeads(db, 20, 1);

  expect(result.ok).toBe(true);
  expect(result.details[0]).toBe('10 allocated, 10 pending, 0 errors');
  expect(result.details).toHaveLength(21);
  expect(await db.lead.count()).toBe(20);
});

it('covers every service when none is chosen', async () => {
  await generateLeads(db, 10, null);

  const services = await db.lead.groupBy({ by: ['serviceId'], _count: true });
  expect(services.map(({ _count }) => _count).sort()).toEqual([3, 3, 4]);
});

it.each([
  { scenario: 'success', subscribed: true, quotaUsed: 0, webhookAnswers: 1 },
  { scenario: 'duplicate', subscribed: true, quotaUsed: 0, webhookAnswers: 5 },
  { scenario: 'failure', subscribed: false, quotaUsed: 4, webhookAnswers: 1 },
  { scenario: 'invalid-signature', subscribed: false, quotaUsed: 4, webhookAnswers: 1 },
] as const)('simulates the payment scenario $scenario', async (expected) => {
  await generateLeads(db, 4, 1);

  const { ok, details } = await simulatePayment(db, expected.scenario, 1);

  expect(ok).toBe(true);
  expect(details.filter((line) => line.startsWith('Webhook answered'))).toHaveLength(
    expected.webhookAnswers,
  );
  const { subscribedAt, quotaUsed } = await provider1();
  expect(subscribedAt !== null).toBe(expected.subscribed);
  expect(quotaUsed).toBe(expected.quotaUsed);
});

it('settles the payment that the provider requested on the dashboard', async () => {
  const requested = await db.payment.create({ data: { providerId: 1 } });

  await simulatePayment(db, 'success', 1);

  expect(await db.payment.findMany()).toMatchObject([{ id: requested.id, status: 'SUCCEEDED' }]);
});
