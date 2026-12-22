import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Enquiry } from '@/lib/enquiry-schema';
import { submitEnquiry } from '@/server/enquiries';
import { createTestDb, resetDatabase } from './test-database';

const db = createTestDb();

const enquiry: Enquiry = {
  customerName: 'Asha Rao',
  mobileNumber: '9999999999',
  city: 'Pune',
  serviceId: 1,
  description: 'Two rooms to pack and move.',
};

beforeEach(() => resetDatabase(db));
afterAll(() => db.$disconnect());

describe('submitEnquiry', () => {
  it('follows the example in the assignment', async () => {
    const first = await submitEnquiry(db, enquiry);
    const otherService = await submitEnquiry(db, { ...enquiry, serviceId: 2 });
    const repeated = await submitEnquiry(db, enquiry);

    expect(first).toMatchObject({ outcome: 'created', lead: enquiry });
    expect(otherService.outcome).toBe('created');
    expect(repeated).toEqual({ outcome: 'duplicate' });
    expect(await db.lead.count()).toBe(2);
  });

  it('saves one enquiry when the same one arrives 20 times at once', async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => submitEnquiry(db, enquiry)));

    expect(results.filter(({ outcome }) => outcome === 'created')).toHaveLength(1);
    expect(results.filter(({ outcome }) => outcome === 'duplicate')).toHaveLength(19);
    expect(await db.lead.count()).toBe(1);
  });

  it('refuses a service that does not exist', async () => {
    const result = await submitEnquiry(db, { ...enquiry, serviceId: 4 });

    expect(result).toEqual({ outcome: 'unknown-service' });
    expect(await db.lead.count()).toBe(0);
  });
});

describe('the leads table', () => {
  it('rejects a duplicate even when the application is bypassed', async () => {
    await db.lead.create({ data: enquiry });
    await expect(db.lead.create({ data: enquiry })).rejects.toMatchObject({ code: 'P2002' });
  });

  it('rejects a mobile number that is not normalized', async () => {
    const create = db.lead.create({ data: { ...enquiry, mobileNumber: '+919999999999' } });
    await expect(create).rejects.toThrow('leads_mobile_number_check');
  });
});
