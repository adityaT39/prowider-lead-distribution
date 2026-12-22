import { afterAll, beforeEach, expect, it } from 'vitest';
import { retryPendingLeads } from '@/server/allocation/retry-pending-leads';
import { submitEnquiry } from '@/server/enquiries';
import { setMailServerDown } from '@/server/notifications/mail-server';
import { retryNotifications } from '@/server/notifications/notify-providers';
import { makeEnquiry } from './make-enquiry';
import { createTestDb, resetDatabase } from './test-database';

const db = createTestDb();

beforeEach(async () => {
  await resetDatabase(db);
  await setMailServerDown(db, false);
});
afterAll(() => db.$disconnect());

const notifications = () => db.notification.findMany({ orderBy: { providerId: 'asc' } });

it('notifies the three providers of a new lead', async () => {
  await submitEnquiry(db, makeEnquiry(1));

  expect(await notifications()).toMatchObject(
    [1, 2, 3].map((providerId) => ({ providerId, status: 'SENT', attempts: 1, lastError: null })),
  );
});

it('keeps the lead and its assignments when emails fail', async () => {
  await setMailServerDown(db, true);

  expect(await submitEnquiry(db, makeEnquiry(1))).toMatchObject({
    outcome: 'created',
    lead: { status: 'ALLOCATED' },
  });
  expect(await db.leadAssignment.count()).toBe(3);
  expect(await notifications()).toMatchObject(
    Array(3).fill({
      status: 'FAILED',
      attempts: 1,
      lastError: 'The mail server is not available.',
    }),
  );
});

it('retries failed emails without creating assignments or using quota', async () => {
  await setMailServerDown(db, true);
  await submitEnquiry(db, makeEnquiry(1));
  expect(await retryNotifications(db)).toEqual({ sent: 0, failed: 3 });

  await setMailServerDown(db, false);
  expect(await retryNotifications(db)).toEqual({ sent: 3, failed: 0 });
  expect(await retryNotifications(db)).toEqual({ sent: 0, failed: 0 });

  expect(await notifications()).toMatchObject(
    Array(3).fill({ status: 'SENT', attempts: 3, lastError: null }),
  );
  expect(await db.leadAssignment.count()).toBe(3);
  expect(await db.provider.findUnique({ where: { id: 1 } })).toMatchObject({ quotaUsed: 1 });
});

it('sends each email once when retries run together', async () => {
  await setMailServerDown(db, true);
  for (let index = 0; index < 5; index++) await submitEnquiry(db, makeEnquiry(2, index));
  await setMailServerDown(db, false);

  const summaries = await Promise.all(Array.from({ length: 6 }, () => retryNotifications(db)));

  expect(summaries.reduce((total, { sent }) => total + sent, 0)).toBe(15);
  expect((await notifications()).every(({ attempts }) => attempts === 2)).toBe(true);
});

it('notifies the providers of a pending lead once it is allocated', async () => {
  await db.provider.update({ where: { id: 1 }, data: { isActive: false } });
  await submitEnquiry(db, makeEnquiry(1));
  expect(await notifications()).toEqual([]);

  await db.provider.update({ where: { id: 1 }, data: { isActive: true } });
  await retryPendingLeads(db);

  expect(await notifications()).toMatchObject(Array(3).fill({ status: 'SENT' }));
});
