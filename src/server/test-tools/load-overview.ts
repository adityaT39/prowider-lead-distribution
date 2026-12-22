import type { PrismaClient } from '@/generated/prisma/client';
import { quotaMonthOf, remainingQuotaIn } from '../allocation/quota-month';
import { isMailServerDown } from '../notifications/mail-server';

const MAX_ROWS = 50;

/** Reads everything that the testing page lists below its buttons. */
export async function loadOverview(db: PrismaClient) {
  const month = quotaMonthOf(new Date());
  const unsent = { status: { not: 'SENT' } } as const;
  const pending = { status: 'PENDING' } as const;
  const [providers, pendingCount, pendingLeads, unsentCount, unsentNotifications, events, isDown] =
    await Promise.all([
      db.provider.findMany({ orderBy: { id: 'asc' } }),
      db.lead.count({ where: pending }),
      db.lead.findMany({ where: pending, orderBy: { id: 'asc' }, take: MAX_ROWS }),
      db.notification.count({ where: unsent }),
      db.notification.findMany({ where: unsent, orderBy: { leadId: 'asc' }, take: MAX_ROWS }),
      db.paymentEvent.findMany({
        orderBy: { receivedAt: 'desc' },
        take: MAX_ROWS,
        include: { payment: true },
      }),
      isMailServerDown(db),
    ]);

  return {
    providers: providers.map((provider) => ({
      ...provider,
      remainingQuota: remainingQuotaIn(month, provider),
    })),
    pendingCount,
    pendingLeads,
    unsentCount,
    unsentNotifications,
    events,
    isMailServerDown: isDown,
  };
}
