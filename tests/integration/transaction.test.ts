import { afterAll, beforeEach, expect, it } from 'vitest';
import type { Prisma } from '@/generated/prisma/client';
import { inTransaction } from '@/server/transaction';
import { createTestDb, resetDatabase } from './test-database';

const db = createTestDb();

beforeEach(() => resetDatabase(db));
afterAll(() => db.$disconnect());

type AddOne = (tx: Prisma.TransactionClient, id: number) => Promise<unknown>;

const withPrisma: AddOne = (tx, id) =>
  tx.provider.update({ where: { id }, data: { quotaUsed: { increment: 1 } } });
const withRawSql: AddOne = (tx, id) =>
  tx.$executeRaw`UPDATE providers SET quota_used = quota_used + 1 WHERE id = ${id}`;

it.each([
  { queries: 'Prisma', addOne: withPrisma },
  { queries: 'raw SQL', addOne: withRawSql },
])('runs a deadlocked transaction again ($queries)', async ({ addOne }) => {
  let attempts = 0;
  let waiting = 2;
  let release = () => {};
  const bothHoldOneLock = new Promise<void>((resolve) => (release = resolve));

  /** Locks two rows. The opposite order in the other transaction causes the deadlock. */
  const updateInOrder = (first: number, second: number) =>
    inTransaction(db, async (tx) => {
      attempts++;
      await addOne(tx, first);
      if (--waiting === 0) release();
      await bothHoldOneLock;
      await addOne(tx, second);
    });
  await Promise.all([updateInOrder(1, 2), updateInOrder(2, 1)]);

  expect(attempts).toBe(3);
  const providers = await db.provider.findMany({ where: { id: { in: [1, 2] } } });
  expect(providers.map(({ quotaUsed }) => quotaUsed)).toEqual([2, 2]);
});

it('does not repeat a transaction that failed for another reason', async () => {
  let attempts = 0;
  const work = inTransaction(db, async () => {
    attempts++;
    throw new Error('Not a deadlock');
  });

  await expect(work).rejects.toThrow('Not a deadlock');
  expect(attempts).toBe(1);
});
