import { getDb } from '@/lib/db';
import { readSecret } from '@/lib/env';
import { logger } from '@/lib/logger';
import { paymentEventSchema } from '@/server/payments/payment-event';
import {
  processPaymentEvent,
  type PaymentEventOutcome,
} from '@/server/payments/process-payment-event';
import { isValidSignature, SIGNATURE_HEADER } from '@/server/payments/webhook-signature';

const RESPONSES: Record<PaymentEventOutcome, { status: number; message: string }> = {
  applied: { status: 200, message: 'The event was processed.' },
  'already-settled': {
    status: 200,
    message: 'The payment was already settled. The event was recorded and changed nothing.',
  },
  duplicate: { status: 409, message: 'This event was already processed. Nothing changed.' },
  'unknown-payment': { status: 404, message: 'This payment does not exist.' },
};

const respond = (status: number, outcome: string, message: string) =>
  Response.json({ outcome, message }, { status });

/** Receives successful and failed payments from the simulated payment gateway. */
export async function POST(request: Request): Promise<Response> {
  try {
    // The signature covers the exact text, so it is checked before the body is parsed.
    const body = await request.text();
    const signature = request.headers.get(SIGNATURE_HEADER);
    if (!isValidSignature(body, signature, readSecret('PAYMENT_WEBHOOK_SECRET'))) {
      logger.warn('Webhook rejected because of its signature');
      return respond(401, 'invalid-signature', 'The signature is not valid. Nothing changed.');
    }

    const parsed = paymentEventSchema.safeParse(parseJson(body));
    if (!parsed.success) return respond(400, 'invalid-event', 'The event is not valid.');

    const event = parsed.data;
    const outcome = await processPaymentEvent(getDb(), event);
    logger.info('Webhook received', { eventId: event.id, type: event.type, outcome });
    return respond(RESPONSES[outcome].status, outcome, RESPONSES[outcome].message);
  } catch (error) {
    logger.error('Webhook could not be processed', { error });
    return respond(500, 'error', 'The event could not be processed. Send it again later.');
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
