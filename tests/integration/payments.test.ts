import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as subscribe } from '@/app/api/subscribe/route';
import { POST as receiveWebhook } from '@/app/api/webhook/payment-success/route';
import { signWebhook, SIGNATURE_HEADER } from '@/server/payments/webhook-signature';
import { submitEnquiry } from '@/server/enquiries';
import { makeEnquiry } from './make-enquiry';
import { createTestDb, resetDatabase } from './test-database';

const db = createTestDb();
vi.mock('@/lib/db', () => ({ getDb: () => db }));

const secret = 'integration-test-webhook-secret-0123456789';

beforeEach(async () => {
  vi.stubEnv('PAYMENT_WEBHOOK_SECRET', secret);
  await resetDatabase(db);
});
afterAll(() => db.$disconnect());

const post = (body: string, headers: HeadersInit = {}) =>
  new Request('http://localhost', { method: 'POST', body, headers });

async function requestPayment(providerId = 1): Promise<string> {
  const response = await subscribe(post(JSON.stringify({ providerId })));
  expect(response.status).toBe(201);
  return (await response.json()).paymentId;
}

/** Sends an event as the payment gateway would, and returns the response status. */
async function send(event: object, signature?: string): Promise<number> {
  const body = JSON.stringify(event);
  const headers = { [SIGNATURE_HEADER]: signature ?? signWebhook(body, secret) };
  return (await receiveWebhook(post(body, headers))).status;
}

const success = (paymentId: string, id = 'evt_1') => ({ id, type: 'payment.succeeded', paymentId });

/** Spends part of Provider 1's quota. */
async function spendQuota(leads: number, firstCustomer = 0): Promise<void> {
  for (let index = 0; index < leads; index++) {
    await submitEnquiry(db, makeEnquiry(1, firstCustomer + index));
  }
}

const provider1 = () => db.provider.findUniqueOrThrow({ where: { id: 1 } });

describe('POST /api/subscribe', () => {
  it('creates a pending payment and activates nothing', async () => {
    await spendQuota(3);
    const paymentId = await requestPayment();

    expect(await db.payment.findMany()).toMatchObject([
      { id: paymentId, providerId: 1, status: 'PENDING' },
    ]);
    expect(await provider1()).toMatchObject({ subscribedAt: null, quotaUsed: 3 });
  });

  it.each([
    { body: '{"providerId":99}', status: 404 },
    { body: '{"providerId":"1"}', status: 400 },
    { body: 'not json', status: 400 },
  ])('answers $status to $body', async ({ body, status }) => {
    expect((await subscribe(post(body))).status).toBe(status);
    expect(await db.payment.count()).toBe(0);
  });
});

describe('POST /api/webhook/payment-success', () => {
  it('activates the subscription and restores the quota', async () => {
    await spendQuota(10);
    const paymentId = await requestPayment();

    expect(await send(success(paymentId))).toBe(200);

    expect(await provider1()).toMatchObject({ subscribedAt: expect.any(Date), quotaUsed: 0 });
    expect(await db.payment.findUnique({ where: { id: paymentId } })).toMatchObject({
      status: 'SUCCEEDED',
      settledAt: expect.any(Date),
    });
    expect(await db.provider.count({ where: { subscribedAt: { not: null } } })).toBe(1);
  });

  it('rejects a repeated event without restoring the quota again', async () => {
    const paymentId = await requestPayment();
    await send(success(paymentId));
    await spendQuota(2);

    expect(await send(success(paymentId))).toBe(409);

    expect((await provider1()).quotaUsed).toBe(2);
    expect(await db.paymentEvent.findMany()).toMatchObject([{ id: 'evt_1', deliveries: 2 }]);
  });

  it('processes one of 20 simultaneous copies', async () => {
    const paymentId = await requestPayment();
    const statuses = await Promise.all(Array.from({ length: 20 }, () => send(success(paymentId))));

    expect(statuses.sort()).toEqual([200, ...Array<number>(19).fill(409)]);
    expect(await db.paymentEvent.findMany()).toMatchObject([{ deliveries: 20 }]);
  });

  it('keeps every rule when leads and payments arrive together', async () => {
    const paymentId = await requestPayment();
    await Promise.all([
      send(success(paymentId)),
      ...Array.from({ length: 25 }, (_, index) => submitEnquiry(db, makeEnquiry(1, index))),
    ]);

    const received = await db.leadAssignment.count({ where: { providerId: 1 } });
    const { quotaUsed } = await provider1();
    expect(quotaUsed).toBeLessThanOrEqual(10);
    expect(received).toBeLessThanOrEqual(20);
    expect(await db.leadAssignment.count()).toBe(received * 3);
  });

  it('records a second event for a settled payment and changes nothing', async () => {
    const paymentId = await requestPayment();
    await send(success(paymentId));
    await spendQuota(2);

    expect(await send(success(paymentId, 'evt_2'))).toBe(200);

    expect((await provider1()).quotaUsed).toBe(2);
    expect(await db.paymentEvent.findUnique({ where: { id: 'evt_2' } })).toMatchObject({
      result: 'IGNORED',
    });
  });

  it('records a failed payment and activates nothing', async () => {
    await spendQuota(2);
    const paymentId = await requestPayment();
    const failure = { id: 'evt_1', type: 'payment.failed', paymentId, reason: 'Card declined.' };

    expect(await send(failure)).toBe(200);
    expect(await send(success(paymentId, 'evt_2'))).toBe(200);

    expect(await provider1()).toMatchObject({ subscribedAt: null, quotaUsed: 2 });
    expect(await db.payment.findUnique({ where: { id: paymentId } })).toMatchObject({
      status: 'FAILED',
      failureReason: 'Card declined.',
    });
  });

  it('rejects an invalid signature and records nothing', async () => {
    const paymentId = await requestPayment();

    expect(await send(success(paymentId), 'sha256=wrong')).toBe(401);
    expect(await send(success(paymentId), signWebhook('another body', secret))).toBe(401);

    expect(await db.paymentEvent.count()).toBe(0);
    expect((await provider1()).subscribedAt).toBeNull();
  });

  it('rejects signed events that it cannot use', async () => {
    const paymentId = await requestPayment();

    expect(await send({ id: 'evt_1', type: 'payment.unknown', paymentId })).toBe(400);
    expect(await send(success(paymentId, 'evt\0'))).toBe(400);
    expect(await send(success('00000000-0000-4000-8000-000000000000'))).toBe(404);
    expect(await db.paymentEvent.count()).toBe(0);
  });

  it('processes nothing when the secret is not configured', async () => {
    const paymentId = await requestPayment();
    vi.stubEnv('PAYMENT_WEBHOOK_SECRET', '');

    expect(await send(success(paymentId), signWebhook('', ''))).toBe(500);
    expect((await provider1()).subscribedAt).toBeNull();
  });
});
