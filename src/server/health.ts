import type { PrismaClient } from '@/generated/prisma/client';

export interface HealthReport {
  services: number;
  providers: number;
}

/** Reads real rows, so it fails when the database is unreachable or not migrated. */
export async function checkHealth(db: PrismaClient): Promise<HealthReport> {
  const [services, providers] = await Promise.all([db.service.count(), db.provider.count()]);
  return { services, providers };
}
