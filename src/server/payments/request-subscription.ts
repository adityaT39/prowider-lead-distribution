import type { Payment, PrismaClient } from '@/generated/prisma/client';

/**
 * Creates a pending payment, or returns null for an unknown provider.
 * It never activates anything: only the signed webhook does that.
 */
export async function requestSubscription(
  db: PrismaClient,
  providerId: number,
): Promise<Payment | null> {
  const provider = await db.provider.findUnique({ where: { id: providerId } });
  return provider && db.payment.create({ data: { providerId } });
}
