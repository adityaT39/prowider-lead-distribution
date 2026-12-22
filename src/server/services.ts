import type { PrismaClient, Service } from '@/generated/prisma/client';

export function listServices(db: PrismaClient): Promise<Service[]> {
  return db.service.findMany({ orderBy: { id: 'asc' } });
}
