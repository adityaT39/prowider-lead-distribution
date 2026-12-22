import { describe, expect, it } from 'vitest';
import { SERVICE_RULES } from '../../prisma/seed-data';

describe('SERVICE_RULES', () => {
  it.each([
    { id: 1, mandatory: [1], rotating: [2, 3, 4] },
    { id: 2, mandatory: [5], rotating: [6, 7, 8] },
    { id: 3, mandatory: [1, 4], rotating: [2, 3, 5, 6, 7, 8] },
  ])('matches the assignment for Service $id', ({ id, mandatory, rotating }) => {
    const rule = SERVICE_RULES.find((service) => service.id === id);
    expect(rule?.mandatoryProviderIds).toEqual(mandatory);
    expect(rule?.rotatingProviderIds).toEqual(rotating);
  });
});
