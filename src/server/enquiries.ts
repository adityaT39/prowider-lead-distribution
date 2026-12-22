import type { Lead, PrismaClient } from '@/generated/prisma/client';
import type { Enquiry } from '@/lib/enquiry-schema';
import { allocateLead } from './allocation/allocate-lead';
import { inTransaction } from './transaction';

export type SubmitEnquiryResult =
  { outcome: 'created'; lead: Lead } | { outcome: 'duplicate' } | { outcome: 'unknown-service' };

/** Saves an enquiry and distributes it in one transaction, so neither happens without the other. */
export async function submitEnquiry(
  db: PrismaClient,
  enquiry: Enquiry,
  now?: Date,
): Promise<SubmitEnquiryResult> {
  const service = await db.service.findUnique({ where: { id: enquiry.serviceId } });
  if (!service) return { outcome: 'unknown-service' };

  return inTransaction(db, async (tx) => {
    // The unique constraint decides, not a prior lookup, so simultaneous requests cannot both win.
    const [lead] = await tx.lead.createManyAndReturn({ data: [enquiry], skipDuplicates: true });
    if (!lead) return { outcome: 'duplicate' };
    return { outcome: 'created', lead: await allocateLead(tx, lead, now) };
  });
}
