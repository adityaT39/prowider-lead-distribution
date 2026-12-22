import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from '@/lib/create-prisma-client';
import { seedDatabase } from '../../prisma/seed-database';

/** Never falls back to DATABASE_URL, because the tests delete data. */
export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL to a database that the tests may wipe.');
  return url;
}

export const createTestDb = () => createPrismaClient(testDatabaseUrl());

/** Returns the database to the state of a fresh installation. */
export async function resetDatabase(db: PrismaClient): Promise<void> {
  await db.$executeRaw`TRUNCATE services, providers RESTART IDENTITY CASCADE`;
  await seedDatabase(db);
}
