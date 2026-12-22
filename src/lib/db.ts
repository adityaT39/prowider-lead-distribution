import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';
import type { PrismaClient } from '@/generated/prisma/client';
import { createPrismaClient } from './create-prisma-client';
import { readEnv } from './env';

const globalForDb = globalThis as unknown as { db?: PrismaClient };

/**
 * Returns the shared database client, creating it on first use so that builds need no database.
 * It lives on `globalThis` because hot reloading would otherwise open a new pool on every change.
 */
export function getDb(): PrismaClient {
  globalForDb.db ??= createPrismaClient(createPool());
  return globalForDb.db;
}

function createPool(): Pool {
  const pool = new Pool({ connectionString: readEnv().DATABASE_URL });
  // Closes idle connections before Vercel suspends the function, so they do not leak on Neon.
  attachDatabasePool(pool);
  return pool;
}
