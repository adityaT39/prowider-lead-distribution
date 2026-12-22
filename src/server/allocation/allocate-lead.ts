import type { Lead, Prisma } from '@/generated/prisma/client';
import { chooseProviders, type Candidate } from './choose-providers';
import { quotaMonthOf } from './quota-month';

type Transaction = Prisma.TransactionClient;

/**
 * Locks the service's rotation until the transaction ends, so leads take their turn one by one.
 * NO KEY UPDATE does not clash with the foreign key lock that saving the lead already holds.
 */
async function lockRotationPosition(tx: Transaction, serviceId: number): Promise<number> {
  const [service] = await tx.$queryRaw<{ rotationPosition: number }[]>`
    SELECT rotation_position AS "rotationPosition"
    FROM services
    WHERE id = ${serviceId}
    FOR NO KEY UPDATE`;
  if (!service) throw new Error(`Service ${serviceId} does not exist.`);
  return service.rotationPosition;
}

/**
 * Locks the service's providers, because other services share them and use the same quotas.
 * Always locking in id order prevents deadlocks between services.
 */
function lockCandidates(tx: Transaction, serviceId: number, month: string): Promise<Candidate[]> {
  return tx.$queryRaw<Candidate[]>`
    SELECT
      provider.id,
      provider.name,
      provider.is_active AS "isActive",
      provider.monthly_quota
        - CASE WHEN provider.quota_month >= ${month} THEN provider.quota_used ELSE 0 END
        AS "remainingQuota",
      rule.rotation_order AS "rotationOrder"
    FROM providers AS provider
    JOIN provider_services AS rule ON rule.provider_id = provider.id
    WHERE rule.service_id = ${serviceId}
    ORDER BY provider.id
    FOR NO KEY UPDATE OF provider`;
}

/**
 * Counts one lead for each provider, starting again from zero in a new month. A request that began
 * just before midnight can arrive after one from the new month, so the month never moves back.
 */
async function countAgainstQuota(
  tx: Transaction,
  providerIds: number[],
  month: string,
): Promise<void> {
  await tx.$executeRaw`
    UPDATE providers
    SET quota_used = CASE WHEN quota_month >= ${month} THEN quota_used + 1 ELSE 1 END,
        quota_month = GREATEST(quota_month, ${month}),
        updated_at = now()
    WHERE id = ANY(${providerIds})`;
}

/**
 * Assigns a pending lead to three providers, or records why it has to wait. The notifications are
 * only saved here. They are sent after the transaction, so a failed email cannot undo it.
 * It must run in a transaction, so that a failure leaves no partial allocation behind.
 */
export async function allocateLead(tx: Transaction, lead: Lead, now = new Date()): Promise<Lead> {
  const month = quotaMonthOf(now);
  const rotationPosition = await lockRotationPosition(tx, lead.serviceId);
  const candidates = await lockCandidates(tx, lead.serviceId, month);
  const choice = chooseProviders(candidates, rotationPosition);

  if (choice.outcome === 'pending') {
    return tx.lead.update({ where: { id: lead.id }, data: { pendingReason: choice.reason } });
  }

  await countAgainstQuota(tx, choice.providerIds, month);
  const assignments = choice.providerIds.map((providerId) => ({ leadId: lead.id, providerId }));
  await tx.leadAssignment.createMany({ data: assignments });
  await tx.notification.createMany({ data: assignments });
  await tx.service.update({
    where: { id: lead.serviceId },
    data: { rotationPosition: choice.rotationPosition },
  });
  return tx.lead.update({
    where: { id: lead.id },
    data: { status: 'ALLOCATED', pendingReason: null },
  });
}
