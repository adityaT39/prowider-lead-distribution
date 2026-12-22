import { randomUUID } from 'node:crypto';
import { POST as receiveWebhook } from '@/app/api/webhook/payment-success/route';
import type { PrismaClient } from '@/generated/prisma/client';
import { readSecret } from '@/lib/env';
import { quotaMonthOf, remainingQuotaIn } from '../allocation/quota-month';
import type { PaymentEventMessage } from '../payments/payment-event';
import { requestSubscription } from '../payments/request-subscription';
import { signWebhook, SIGNATURE_HEADER } from '../payments/webhook-signature';
import type { ToolResult } from './tool-result';

export type PaymentScenario = 'success' | 'failure' | 'duplicate' | 'invalid-signature';

const DUPLICATE_COPIES = 5;

interface WebhookAnswer {
  status: number;
  message: string;
}

/** Calls the webhook's own code with the request that a payment gateway would send. */
async function sendWebhook(event: PaymentEventMessage, secret: string): Promise<WebhookAnswer> {
  const body = JSON.stringify(event);
  const response = await receiveWebhook(
    new Request('http://localhost/api/webhook/payment-success', {
      method: 'POST',
      headers: { [SIGNATURE_HEADER]: signWebhook(body, secret) },
      body,
    }),
  );
  return { status: response.status, message: (await response.json()).message };
}

/** Uses the payment that the provider requested on the dashboard, or requests a new one. */
async function findOrRequestPayment(db: PrismaClient, providerId: number): Promise<string> {
  const pending = await db.payment.findFirst({
    where: { providerId, status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
  });
  const payment = pending ?? (await requestSubscription(db, providerId));
  if (!payment) throw new Error(`Provider ${providerId} does not exist.`);
  return payment.id;
}

async function describeProvider(db: PrismaClient, providerId: number): Promise<string> {
  const provider = await db.provider.findUniqueOrThrow({ where: { id: providerId } });
  const subscription = provider.subscribedAt ? 'active' : 'not active';
  const remaining = remainingQuotaIn(quotaMonthOf(new Date()), provider);
  return `subscription ${subscription}, ${remaining} of ${provider.monthlyQuota} leads remaining`;
}

function sendScenario(scenario: PaymentScenario, paymentId: string): Promise<WebhookAnswer[]> {
  const secret = readSecret('PAYMENT_WEBHOOK_SECRET');
  const id = `evt_${randomUUID()}`;
  const success: PaymentEventMessage = { id, type: 'payment.succeeded', paymentId };
  switch (scenario) {
    case 'success':
      return Promise.all([sendWebhook(success, secret)]);
    case 'failure': {
      const reason = 'The bank declined the payment.';
      const failure: PaymentEventMessage = { id, type: 'payment.failed', paymentId, reason };
      return Promise.all([sendWebhook(failure, secret)]);
    }
    case 'duplicate':
      return Promise.all(
        Array.from({ length: DUPLICATE_COPIES }, () => sendWebhook(success, secret)),
      );
    case 'invalid-signature':
      return Promise.all([sendWebhook(success, 'not-the-shared-secret')]);
  }
}

const EXPECTED_STATUSES: Record<PaymentScenario, number[]> = {
  success: [200],
  failure: [200],
  duplicate: [200, ...Array<number>(DUPLICATE_COPIES - 1).fill(409)],
  'invalid-signature': [401],
};

const TITLES: Record<PaymentScenario, string> = {
  success: 'Successful payment',
  failure: 'Failed payment',
  duplicate: `The same event sent ${DUPLICATE_COPIES} times at once`,
  'invalid-signature': 'Webhook with an invalid signature',
};

export async function simulatePayment(
  db: PrismaClient,
  scenario: PaymentScenario,
  providerId: number,
): Promise<ToolResult> {
  const paymentId = await findOrRequestPayment(db, providerId);
  const before = await describeProvider(db, providerId);
  const answers = await sendScenario(scenario, paymentId);
  const after = await describeProvider(db, providerId);
  const { status } = await db.payment.findUniqueOrThrow({ where: { id: paymentId } });

  const statuses = answers.map((answer) => answer.status).sort((a, b) => a - b);
  return {
    title: `${TITLES[scenario]} for Provider ${providerId}`,
    ok: statuses.join() === EXPECTED_STATUSES[scenario].join(),
    details: [
      `Before: ${before}`,
      ...answers.map((answer) => `Webhook answered ${answer.status}: ${answer.message}`),
      `Payment ${paymentId}: ${status.toLowerCase()}`,
      `After: ${after}`,
    ],
  };
}
