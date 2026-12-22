import { z } from 'zod';

/** The body that the simulated payment gateway sends to the webhook. */
export const paymentEventSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().min(1).max(100),
    type: z.literal('payment.succeeded'),
    paymentId: z.uuid(),
  }),
  z.object({
    id: z.string().min(1).max(100),
    type: z.literal('payment.failed'),
    paymentId: z.uuid(),
    reason: z.string().max(200).default('No reason given.'),
  }),
]);

export type PaymentEventMessage = z.infer<typeof paymentEventSchema>;
