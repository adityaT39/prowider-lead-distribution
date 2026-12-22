import { PrismaPg } from '@prisma/adapter-pg';
import type { Pool } from 'pg';
import { PrismaClient } from '@/generated/prisma/client';

/** Accepts a connection string, or an existing pool when the caller needs control over it. */
export function createPrismaClient(connection: string | Pool): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg(connection) });
}
