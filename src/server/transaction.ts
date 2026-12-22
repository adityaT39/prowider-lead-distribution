import { Prisma, type PrismaClient } from '@/generated/prisma/client';
import { logger } from '@/lib/logger';

const MAX_ATTEMPTS = 3;
const POSTGRES_DEADLOCK = '40P01';

/** Prisma reports a deadlock as P2034, or as the PostgreSQL code when the query is raw SQL. */
function isDeadlock(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  return error.code === 'P2034' || JSON.stringify(error.meta ?? {}).includes(POSTGRES_DEADLOCK);
}

/**
 * Runs `work` in one transaction. Leads that arrive together wait for each other's locks, so the
 * limits are longer than Prisma's defaults of two and five seconds.
 *
 * PostgreSQL ends a deadlock by rolling back one of the transactions. That one runs again from the
 * start, so any effect of `work` outside the database can happen more than once.
 */
export async function inTransaction<Result>(
  db: PrismaClient,
  work: (tx: Prisma.TransactionClient) => Promise<Result>,
): Promise<Result> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.$transaction(work, { maxWait: 15_000, timeout: 20_000 });
    } catch (error) {
      if (!isDeadlock(error) || attempt === MAX_ATTEMPTS) throw error;
      logger.warn('Transaction deadlocked and will run again', { attempt });
    }
  }
}
