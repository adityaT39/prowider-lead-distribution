import 'dotenv/config';
import { createPrismaClient } from '../src/lib/create-prisma-client';
import { readEnv } from '../src/lib/env';
import { logger } from '../src/lib/logger';
import { seedDatabase } from './seed-database';

const db = createPrismaClient(readEnv().DATABASE_URL);

try {
  await seedDatabase(db);
  logger.info('Database seeded');
} catch (error) {
  logger.error('Database seeding failed', { error });
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
