import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from './create-prisma-client';
import { readEnv } from './env';

const globalForDb = globalThis as unknown as { db?: PrismaClient };

/**
 * Returns the shared database client, creating it on first use so that builds need no database.
 * It lives on `globalThis` because hot reloading would otherwise open a new pool on every change.
 */
export function getDb(): PrismaClient {
  globalForDb.db ??= createPrismaClient(readEnv().DATABASE_URL);
  return globalForDb.db;
}
