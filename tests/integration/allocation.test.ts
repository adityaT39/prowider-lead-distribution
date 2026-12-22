import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Lead } from '@/generated/prisma/client';
import { retryPendingLeads } from '@/server/allocation/retry-pending-leads';
import { submitEnquiry } from '@/server/enquiries';
import { makeEnquiry } from './make-enquiry';
import { createTestDb, resetDatabase } from './test-database';

const db = createTestDb();
const december = new Date('2026-12-15T06:00:00Z');
const january = new Date('2027-01-01T06:00:00Z');

beforeEach(() => resetDatabase(db));
afterAll(() => db.$disconnect());

async function submit(serviceId: number, index: number, now = december): Promise<Lead> {
  const result = await submitEnquiry(db, makeEnquiry(serviceId, index), now);
  if (result.outcome !== 'created') throw new Error(`Unexpected outcome: ${result.outcome}`);
  return result.lead;
}

/** Submits leads one after another. */
async function submitInTurn(serviceId: number, count: number): Promise<Lead[]> {
  const leads: Lead[] = [];
  for (let index = 0; index < count; index++) leads.push(await submit(serviceId, index));
  return leads;
}

async function providersOf(leadId: number): Promise<number[]> {
  const assignments = await db.leadAssignment.findMany({ where: { leadId } });
  return assignments.map(({ providerId }) => providerId).sort((a, b) => a - b);
}

/** Leads received by Providers 1 to 8, in that order. */
async function leadsPerProvider(): Promise<number[]> {
  const providers = await db.provider.findMany({
    orderBy: { id: 'asc' },
    include: { _count: { select: { assignments: true } } },
  });
  return providers.map(({ _count }) => _count.assignments);
}

/** Checks the rules that must hold after any mix of requests. */
async function expectConsistentData(): Promise<void> {
  const leads = await db.lead.findMany({ include: { assignments: true } });
  for (const { status, assignments, pendingReason } of leads) {
    expect(assignments).toHaveLength(status === 'ALLOCATED' ? 3 : 0);
    expect(pendingReason === null).toBe(status === 'ALLOCATED');
  }

  const providers = await db.provider.findMany({ orderBy: { id: 'asc' } });
  expect(providers.map(({ quotaUsed }) => quotaUsed)).toEqual(await leadsPerProvider());
  expect(providers.every(({ quotaUsed }) => quotaUsed <= 10)).toBe(true);
}

describe('allocation rules', () => {
  it.each([
    { serviceId: 1, expected: [6, 4, 4, 4, 0, 0, 0, 0] },
    { serviceId: 2, expected: [0, 0, 0, 0, 6, 4, 4, 4] },
    { serviceId: 3, expected: [6, 1, 1, 6, 1, 1, 1, 1] },
  ])('shares six Service $serviceId leads fairly', async ({ serviceId, expected }) => {
    await submitInTurn(serviceId, 6);

    expect(await leadsPerProvider()).toEqual(expected);
    await expectConsistentData();
  });

  it('continues the rotation after the application restarts', async () => {
    const first = await submit(1, 1);
    const restartedDb = createTestDb();
    const result = await submitEnquiry(restartedDb, makeEnquiry(1, 2), december);
    await restartedDb.$disconnect();

    expect(await providersOf(first.id)).toEqual([1, 2, 3]);
    expect(result).toMatchObject({ outcome: 'created' });
    expect(await leadsPerProvider()).toEqual([2, 2, 1, 1, 0, 0, 0, 0]);
  });

  it('gives an inactive provider nothing', async () => {
    await db.provider.update({ where: { id: 2 }, data: { isActive: false } });
    await submitInTurn(1, 3);

    expect(await leadsPerProvider()).toEqual([3, 0, 3, 3, 0, 0, 0, 0]);
  });

  it('allocates nothing when saving the assignments fails', async () => {
    await db.$executeRaw`
      ALTER TABLE lead_assignments ADD CONSTRAINT forced_failure CHECK (provider_id <> 3)`;
    try {
      await expect(submit(1, 1)).rejects.toThrow('forced_failure');
    } finally {
      await db.$executeRaw`ALTER TABLE lead_assignments DROP CONSTRAINT forced_failure`;
    }

    expect(await db.lead.count()).toBe(0);
    expect(await db.provider.count({ where: { quotaUsed: { gt: 0 } } })).toBe(0);
  });
});

describe('quotas and pending leads', () => {
  it('keeps the eleventh lead pending when the mandatory provider is full', async () => {
    const leads = await submitInTurn(1, 11);

    expect(leads.slice(0, 10).every(({ status }) => status === 'ALLOCATED')).toBe(true);
    expect(leads[10]).toMatchObject({
      status: 'PENDING',
      pendingReason: 'Mandatory provider unavailable: Provider 1 has used its monthly quota.',
    });
    await expectConsistentData();
  });

  it('starts a new quota in a new month', async () => {
    await submitInTurn(1, 10);
    const lead = await submit(1, 10, january);

    expect(lead.status).toBe('ALLOCATED');
    expect(await db.provider.findUnique({ where: { id: 1 } })).toMatchObject({
      quotaUsed: 1,
      quotaMonth: '2027-01',
    });
  });

  it('never moves the quota back to an earlier month', async () => {
    await submit(1, 1, january);
    await submit(1, 2, december);

    expect(await db.provider.findUnique({ where: { id: 1 } })).toMatchObject({
      quotaUsed: 2,
      quotaMonth: '2027-01',
    });
  });

  it('retries a pending lead without assigning it twice', async () => {
    await db.provider.update({ where: { id: 5 }, data: { isActive: false } });
    const lead = await submit(2, 1);
    expect(lead.pendingReason).toBe('Mandatory provider unavailable: Provider 5 is inactive.');

    expect(await retryPendingLeads(db, december)).toMatchObject([{ status: 'PENDING' }]);

    await db.provider.update({ where: { id: 5 }, data: { isActive: true } });
    await Promise.all(Array.from({ length: 5 }, () => retryPendingLeads(db, december)));

    expect(await providersOf(lead.id)).toEqual([5, 6, 7]);
    await expectConsistentData();
  });
});

describe('simultaneous enquiries', () => {
  it('allocates 10 of 20 Service 1 leads and keeps the rest pending', async () => {
    const leads = await Promise.all(Array.from({ length: 20 }, (_, index) => submit(1, index)));

    expect(leads.filter(({ status }) => status === 'ALLOCATED')).toHaveLength(10);
    const [mandatory, ...others] = await leadsPerProvider();
    expect(mandatory).toBe(10);
    expect(others.slice(0, 3).sort()).toEqual([6, 7, 7]);
    await expectConsistentData();
  });

  it('keeps every rule when 60 leads for all services arrive together', async () => {
    await Promise.all(Array.from({ length: 60 }, (_, index) => submit((index % 3) + 1, index)));

    expect(await db.lead.count()).toBe(60);
    await expectConsistentData();
  });

  it('counts a duplicate only once', async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () => submitEnquiry(db, makeEnquiry(3), december)),
    );

    expect(results.filter(({ outcome }) => outcome === 'created')).toHaveLength(1);
    expect(await db.leadAssignment.count()).toBe(3);
    await expectConsistentData();
  });
});
