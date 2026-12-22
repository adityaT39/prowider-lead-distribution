import type { PrismaClient } from '@/generated/prisma/client';
import { inTransaction } from '../transaction';
import type { PaymentEventMessage } from './payment-event';

export type PaymentEventOutcome =
  /** The event settled the payment. */
  | 'applied'
  /** A different event had already settled the payment. */
  | 'already-settled'
  /** This event was processed before. */
  | 'duplicate'
  | 'unknown-payment';

/**
 * Applies a verified webhook event once. A success activates the subscription and restores the
 * full quota. The event, the payment and the provider change together or not at all.
 */
export function processPaymentEvent(
  db: PrismaClient,
  event: PaymentEventMessage,
  now = new Date(),
): Promise<PaymentEventOutcome> {
  return inTransaction(db, async (tx) => {
    // The lock makes simultaneous events for one payment take turns.
    await tx.$queryRaw`SELECT id FROM payments WHERE id = ${event.paymentId}::uuid FOR UPDATE`;
    const payment = await tx.payment.findUnique({ where: { id: event.paymentId } });
    if (!payment) return 'unknown-payment';

    const isSettled = payment.status !== 'PENDING';
    // The primary key decides whether the event is new, even when copies arrive together.
    const { count } = await tx.paymentEvent.createMany({
      data: {
        id: event.id,
        paymentId: payment.id,
        type: event.type,
        result: isSettled ? 'IGNORED' : 'APPLIED',
        receivedAt: now,
      },
      skipDuplicates: true,
    });
    if (count === 0) {
      await tx.paymentEvent.update({
        where: { id: event.id },
        data: { deliveries: { increment: 1 } },
      });
      return 'duplicate';
    }
    if (isSettled) return 'already-settled';

    if (event.type === 'payment.failed') {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED', failureReason: event.reason, settledAt: now },
      });
      return 'applied';
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: { status: 'SUCCEEDED', settledAt: now },
    });
    await tx.provider.update({
      where: { id: payment.providerId },
      data: { subscribedAt: now, quotaUsed: 0 },
    });
    return 'applied';
  });
}
