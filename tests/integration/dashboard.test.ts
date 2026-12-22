import { afterAll, beforeEach, expect, it } from 'vitest';
import { EMPTY_QUERY, type DashboardQuery } from '@/lib/dashboard-query';
import { loadDashboard } from '@/server/dashboard';
import { submitEnquiry } from '@/server/enquiries';
import { makeEnquiry } from './make-enquiry';
import { createTestDb, resetDatabase } from './test-database';

const db = createTestDb();
const december = new Date('2026-12-15T06:00:00Z');
const january = new Date('2027-01-01T06:00:00Z');

beforeEach(() => resetDatabase(db));
afterAll(() => db.$disconnect());

async function load(providerId: number, query: Partial<DashboardQuery> = {}, now = december) {
  const providers = await loadDashboard(db, { ...EMPTY_QUERY, ...query }, now);
  return providers.find(({ id }) => id === providerId)!;
}

it('shows all eight providers before any lead arrives', async () => {
  const providers = await loadDashboard(db, EMPTY_QUERY, december);

  expect(providers).toHaveLength(8);
  expect(providers[0]).toEqual({
    id: 1,
    name: 'Provider 1',
    isActive: true,
    serviceNames: ['Service 1', 'Service 3'],
    monthlyQuota: 10,
    remainingQuota: 10,
    isSubscribed: false,
    lastPaymentStatus: null,
    totalLeads: 0,
    matchingLeads: 0,
    leads: [],
    page: 1,
    pageCount: 1,
  });
});

it('shows a delivered lead with every detail, only to its providers', async () => {
  await submitEnquiry(db, makeEnquiry(1, 7), december);

  expect(await load(1)).toMatchObject({
    totalLeads: 1,
    remainingQuota: 9,
    leads: [
      {
        customerName: 'Customer 7',
        mobileNumber: '9000000007',
        city: 'Pune',
        serviceName: 'Service 1',
        description: 'Two rooms to pack and move.',
        receivedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
      },
    ],
  });
  expect(await load(5)).toMatchObject({ totalLeads: 0, remainingQuota: 10, leads: [] });
});

it('restores the remaining quota in a new month and keeps the total', async () => {
  await submitEnquiry(db, makeEnquiry(1), december);

  expect(await load(1, {}, january)).toMatchObject({ totalLeads: 1, remainingQuota: 10 });
});

it('splits leads into pages, newest first', async () => {
  for (let index = 1; index <= 7; index++) {
    await submitEnquiry(db, makeEnquiry(1, index), december);
  }
  const names = async (page: number) =>
    (await load(1, { pages: { 1: page } })).leads.map(({ customerName }) => customerName);

  expect(await names(1)).toEqual([7, 6, 5, 4, 3].map((index) => `Customer ${index}`));
  expect(await names(2)).toEqual(['Customer 2', 'Customer 1']);
  expect(await load(1, { pages: { 1: 99 } })).toMatchObject({ page: 2, pageCount: 2 });
});

it('searches and filters without changing the totals', async () => {
  const urgent = { description: 'Urgent: 50% packed' };
  await submitEnquiry(db, makeEnquiry(1, 1), december);
  await submitEnquiry(db, { ...makeEnquiry(3, 2), city: 'Nagpur', ...urgent }, december);

  const find = async (query: Partial<DashboardQuery>) => {
    const { matchingLeads, totalLeads, leads } = await load(1, query);
    expect(totalLeads).toBe(2);
    expect(leads).toHaveLength(matchingLeads);
    return leads.map(({ customerName }) => customerName);
  };

  expect(await find({ search: 'customer 1' })).toEqual(['Customer 1']);
  expect(await find({ search: '0000002' })).toEqual(['Customer 2']);
  expect(await find({ search: 'NAGPUR' })).toEqual(['Customer 2']);
  expect(await find({ search: 'urgent' })).toEqual(['Customer 2']);
  expect(await find({ search: '%' })).toEqual(['Customer 2']);
  expect(await find({ search: '_' })).toEqual([]);
  expect(await find({ serviceId: 3 })).toEqual(['Customer 2']);
  expect(await find({ serviceId: 1, search: 'nagpur' })).toEqual([]);
});
