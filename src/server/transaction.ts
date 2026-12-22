import type { Prisma, PrismaClient } from '@/generated/prisma/client';

/**
 * Runs `work` in one transaction. Leads that arrive together wait for each other's locks, so the
 * limits are longer than Prisma's defaults of two and five seconds.
 */
export function inTransaction<Result>(
  db: PrismaClient,
  work: (tx: Prisma.TransactionClient) => Promise<Result>,
): Promise<Result> {
  return db.$transaction(work, { maxWait: 15_000, timeout: 20_000 });
}
