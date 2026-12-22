import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { checkHealth } from '@/server/health';
import { listProviders } from '@/server/providers';
import { seedDatabase } from '../../prisma/seed-database';
import { createTestDb } from './test-database';

const db = createTestDb();

beforeEach(async () => {
  await db.providerService.deleteMany();
  await db.provider.deleteMany();
  await db.service.deleteMany();
  await seedDatabase(db);
});

afterAll(() => db.$disconnect());

describe('seedDatabase', () => {
  it('creates 3 services and 8 providers', async () => {
    expect(await checkHealth(db)).toEqual({ services: 3, providers: 8 });
  });

  it('gives every provider the services and quota from the assignment', async () => {
    const providers = await listProviders(db);

    expect(providers.map(({ name, serviceNames }) => [name, ...serviceNames])).toEqual([
      ['Provider 1', 'Service 1', 'Service 3'],
      ['Provider 2', 'Service 1', 'Service 3'],
      ['Provider 3', 'Service 1', 'Service 3'],
      ['Provider 4', 'Service 1', 'Service 3'],
      ['Provider 5', 'Service 2', 'Service 3'],
      ['Provider 6', 'Service 2', 'Service 3'],
      ['Provider 7', 'Service 2', 'Service 3'],
      ['Provider 8', 'Service 2', 'Service 3'],
    ]);
    expect(providers.every(({ monthlyQuota }) => monthlyQuota === 10)).toBe(true);
  });

  it('keeps existing data when it runs again', async () => {
    await db.provider.update({ where: { id: 2 }, data: { isActive: false } });

    await seedDatabase(db);

    expect(await checkHealth(db)).toEqual({ services: 3, providers: 8 });
    expect((await db.provider.findUniqueOrThrow({ where: { id: 2 } })).isActive).toBe(false);
  });
});

describe('database constraints', () => {
  it('rejects a negative quota', async () => {
    const update = db.provider.update({ where: { id: 1 }, data: { monthlyQuota: -1 } });
    await expect(update).rejects.toThrow('providers_monthly_quota_check');
  });

  it('rejects a rotating provider without a place in the rotation', async () => {
    const update = db.providerService.update({
      where: { serviceId_providerId: { serviceId: 1, providerId: 2 } },
      data: { rotationOrder: null },
    });
    await expect(update).rejects.toThrow('provider_services_rotation_order_check');
  });
});
