import type { PrismaClient } from '../src/generated/prisma/client';
import { providers, providerServices, services } from './seed-data';

/**
 * Creates the services, providers and allocation rules that do not exist yet.
 * It never changes existing rows, so it is safe to run on every deployment.
 */
export async function seedDatabase(db: PrismaClient): Promise<void> {
  await db.$transaction([
    db.service.createMany({ data: services, skipDuplicates: true }),
    db.provider.createMany({ data: providers, skipDuplicates: true }),
    db.providerService.createMany({ data: providerServices, skipDuplicates: true }),
  ]);
}
