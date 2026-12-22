import type { PaymentStatus, Prisma, PrismaClient } from '@/generated/prisma/client';
import type { DashboardQuery } from '@/lib/dashboard-query';
import { quotaMonthOf, remainingQuotaIn } from './allocation/quota-month';

export const LEADS_PER_PAGE = 5;

export interface DashboardLead {
  id: number;
  customerName: string;
  mobileNumber: string;
  city: string;
  serviceName: string;
  description: string;
  receivedAt: string;
}

export interface DashboardProvider {
  id: number;
  name: string;
  isActive: boolean;
  serviceNames: string[];
  monthlyQuota: number;
  remainingQuota: number;
  isSubscribed: boolean;
  /** Status of the latest payment, or null when the provider never requested a subscription. */
  lastPaymentStatus: PaymentStatus | null;
  /** Every lead ever received, whatever the filters are. */
  totalLeads: number;
  /** Leads that match the filters. `leads` holds one page of them, newest first. */
  matchingLeads: number;
  leads: DashboardLead[];
  page: number;
  pageCount: number;
}

/** Makes the search text literal, because % and _ are wildcards in SQL patterns. */
const escapeWildcards = (text: string) => text.replace(/[\\%_]/g, '\\$&');

function matchingLeads({ search, serviceId }: DashboardQuery): Prisma.LeadWhereInput {
  const contains = { contains: escapeWildcards(search), mode: 'insensitive' } as const;
  return {
    ...(serviceId !== null && { serviceId }),
    ...(search && {
      OR: [
        { customerName: contains },
        { mobileNumber: contains },
        { city: contains },
        { description: contains },
      ],
    }),
  };
}

/** Counts the assignments of each provider, optionally only for some leads. */
async function countByProvider(
  db: PrismaClient,
  lead?: Prisma.LeadWhereInput,
): Promise<Map<number, number>> {
  const groups = await db.leadAssignment.groupBy({
    by: ['providerId'],
    where: { lead },
    _count: true,
  });
  return new Map(groups.map(({ providerId, _count }) => [providerId, _count]));
}

async function listLeads(
  db: PrismaClient,
  providerId: number,
  lead: Prisma.LeadWhereInput,
  page: number,
): Promise<DashboardLead[]> {
  const assignments = await db.leadAssignment.findMany({
    where: { providerId, lead },
    orderBy: [{ assignedAt: 'desc' }, { leadId: 'desc' }],
    skip: (page - 1) * LEADS_PER_PAGE,
    take: LEADS_PER_PAGE,
    include: { lead: { include: { service: true } } },
  });
  return assignments.map(({ lead: { service, ...details }, assignedAt }) => ({
    id: details.id,
    customerName: details.customerName,
    mobileNumber: details.mobileNumber,
    city: details.city,
    serviceName: service.name,
    description: details.description,
    receivedAt: assignedAt.toISOString(),
  }));
}

/** Reads every provider with its quota and one page of its matching leads. */
export async function loadDashboard(
  db: PrismaClient,
  query: DashboardQuery,
  now = new Date(),
): Promise<DashboardProvider[]> {
  const month = quotaMonthOf(now);
  const filter = matchingLeads(query);
  const [providers, totals, matches] = await Promise.all([
    db.provider.findMany({
      orderBy: { id: 'asc' },
      include: {
        services: { orderBy: { serviceId: 'asc' }, include: { service: true } },
        payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    }),
    countByProvider(db),
    countByProvider(db, filter),
  ]);

  return Promise.all(
    providers.map(async (provider) => {
      const matchCount = matches.get(provider.id) ?? 0;
      const pageCount = Math.max(1, Math.ceil(matchCount / LEADS_PER_PAGE));
      const page = Math.min(query.pages[provider.id] ?? 1, pageCount);
      return {
        id: provider.id,
        name: provider.name,
        isActive: provider.isActive,
        serviceNames: provider.services.map(({ service }) => service.name),
        monthlyQuota: provider.monthlyQuota,
        remainingQuota: remainingQuotaIn(month, provider),
        isSubscribed: provider.subscribedAt !== null,
        lastPaymentStatus: provider.payments[0]?.status ?? null,
        totalLeads: totals.get(provider.id) ?? 0,
        matchingLeads: matchCount,
        leads: matchCount > 0 ? await listLeads(db, provider.id, filter, page) : [],
        page,
        pageCount,
      };
    }),
  );
}
