import { z } from 'zod';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { requestSubscription } from '@/server/payments/request-subscription';

const subscribeSchema = z.object({ providerId: z.int().positive().max(1_000_000) });

const fail = (status: number, message: string) => Response.json({ message }, { status });

export async function POST(request: Request): Promise<Response> {
  const parsed = subscribeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, 'Send a providerId.');

  const { providerId } = parsed.data;
  try {
    const payment = await requestSubscription(getDb(), providerId);
    if (!payment) return fail(404, 'This provider does not exist.');

    logger.info('Subscription requested', { providerId, paymentId: payment.id });
    return Response.json({ paymentId: payment.id, status: payment.status }, { status: 201 });
  } catch (error) {
    logger.error('Subscription could not be requested', { providerId, error });
    return fail(500, 'Something went wrong. Please try again.');
  }
}
