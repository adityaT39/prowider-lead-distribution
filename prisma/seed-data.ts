import { AllocationRole } from '../src/generated/prisma/enums';

export const MONTHLY_LEAD_QUOTA = 10;

export const PROVIDER_IDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

interface ServiceRule {
  id: number;
  name: string;
  mandatoryProviderIds: number[];
  /** Listed in rotation order. */
  rotatingProviderIds: number[];
}

/** The allocation rules from section 6 of the assignment. */
export const SERVICE_RULES: ServiceRule[] = [
  { id: 1, name: 'Service 1', mandatoryProviderIds: [1], rotatingProviderIds: [2, 3, 4] },
  { id: 2, name: 'Service 2', mandatoryProviderIds: [5], rotatingProviderIds: [6, 7, 8] },
  {
    id: 3,
    name: 'Service 3',
    mandatoryProviderIds: [1, 4],
    rotatingProviderIds: [2, 3, 5, 6, 7, 8],
  },
];

export const services = SERVICE_RULES.map(({ id, name }) => ({ id, name }));

export const providers = PROVIDER_IDS.map((id) => ({
  id,
  name: `Provider ${id}`,
  monthlyQuota: MONTHLY_LEAD_QUOTA,
}));

export const providerServices = SERVICE_RULES.flatMap((service) => [
  ...service.mandatoryProviderIds.map((providerId) => ({
    serviceId: service.id,
    providerId,
    role: AllocationRole.MANDATORY,
    rotationOrder: null,
  })),
  ...service.rotatingProviderIds.map((providerId, index) => ({
    serviceId: service.id,
    providerId,
    role: AllocationRole.ROTATING,
    rotationOrder: index + 1,
  })),
]);
