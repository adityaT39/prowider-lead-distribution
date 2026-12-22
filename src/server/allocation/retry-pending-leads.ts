import type { Lead, PrismaClient } from '@/generated/prisma/client';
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

/** Retries every pending lead, oldest first, and returns those that were still pending. */
export async function retryPendingLeads(db: PrismaClient, now?: Date): Promise<Lead[]> {
  const pending = await db.lead.findMany({
    where: { status: 'PENDING' },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

  const retried: Lead[] = [];
  for (const { id } of pending) {
    const lead = await retryLead(db, id, now);
    if (lead) retried.push(lead);
  }
  return retried;
}
