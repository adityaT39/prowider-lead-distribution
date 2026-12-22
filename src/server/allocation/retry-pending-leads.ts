import type { Lead, PrismaClient } from '@/generated/prisma/client';
import { logger } from '@/lib/logger';
import { notifyProviders } from '../notifications/notify-providers';
import { inTransaction } from '../transaction';
import { allocateLead } from './allocate-lead';

/** Allocates one lead again. Returns null when it is no longer pending. */
function retryLead(db: PrismaClient, leadId: number, now?: Date): Promise<Lead | null> {
  return inTransaction(db, async (tx) => {
    // The lock makes a second retry wait, and then find that the lead is no longer pending.
    await tx.$queryRaw`SELECT id FROM leads WHERE id = ${leadId} FOR NO KEY UPDATE`;
    const lead = await tx.lead.findUnique({ where: { id: leadId, status: 'PENDING' } });
    return lead && allocateLead(tx, lead, now);
  });
}

export interface RetrySummary {
  allocated: number;
  stillPending: number;
  failed: number;
}

/** Retries every pending lead, oldest first. An error with one lead does not stop the others. */
export async function retryPendingLeads(db: PrismaClient, now?: Date): Promise<RetrySummary> {
  const pending = await db.lead.findMany({
    where: { status: 'PENDING' },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

  const summary: RetrySummary = { allocated: 0, stillPending: 0, failed: 0 };
  for (const { id } of pending) {
    try {
      const lead = await retryLead(db, id, now);
      if (lead?.status === 'ALLOCATED') {
        summary.allocated++;
        await notifyProviders(db, id);
      }
      if (lead?.status === 'PENDING') summary.stillPending++;
    } catch (error) {
      summary.failed++;
      logger.error('Pending lead could not be retried', { leadId: id, error });
    }
  }
  return summary;
}
