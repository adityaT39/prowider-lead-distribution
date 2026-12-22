import type { PrismaClient } from '@/generated/prisma/client';

export interface ProviderSummary {
  id: number;
  name: string;
  monthlyQuota: number;
  serviceNames: string[];
}

export async function listProviders(db: PrismaClient): Promise<ProviderSummary[]> {
  const providers = await db.provider.findMany({
    orderBy: { id: 'asc' },
    include: { services: { orderBy: { serviceId: 'asc' }, include: { service: true } } },
  });
  return providers.map(({ id, name, monthlyQuota, services }) => ({
    id,
    name,
    monthlyQuota,
    serviceNames: services.map(({ service }) => service.name),
  }));
}
