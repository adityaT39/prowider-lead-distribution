import type { Lead, PrismaClient } from '@/generated/prisma/client';
import type { Enquiry } from '@/lib/enquiry-schema';

export type SubmitEnquiryResult =
  { outcome: 'created'; lead: Lead } | { outcome: 'duplicate' } | { outcome: 'unknown-service' };

export async function submitEnquiry(
  db: PrismaClient,
  enquiry: Enquiry,
): Promise<SubmitEnquiryResult> {
  const service = await db.service.findUnique({ where: { id: enquiry.serviceId } });
  if (!service) return { outcome: 'unknown-service' };

  // The unique constraint decides, not a prior lookup, so simultaneous requests cannot both win.
  const [lead] = await db.lead.createManyAndReturn({ data: [enquiry], skipDuplicates: true });
  return lead ? { outcome: 'created', lead } : { outcome: 'duplicate' };
}
