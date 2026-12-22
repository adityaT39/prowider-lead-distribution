import { z } from 'zod';
import { isStorableText } from '@/lib/storable-text';

const eventId = z.string().min(1).max(100).refine(isStorableText);

/** The body that the simulated payment gateway sends to the webhook. */
export const paymentEventSchema = z.discriminatedUnion('type', [
  z.object({
    id: eventId,
    type: z.literal('payment.succeeded'),
    paymentId: z.uuid(),
  }),
  z.object({
    id: eventId,
    type: z.literal('payment.failed'),
    paymentId: z.uuid(),
    reason: z.string().max(200).refine(isStorableText).default('No reason given.'),
  }),
]);

export type PaymentEventMessage = z.infer<typeof paymentEventSchema>;
