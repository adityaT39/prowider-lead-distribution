import type { PrismaClient } from '@/generated/prisma/client';
import { logger } from '@/lib/logger';
import { inTransaction } from '../transaction';
import { isMailServerDown, sendEmail, type Email } from './mail-server';

export interface NotificationSummary {
  sent: number;
  failed: number;
}

/** Tries to send one email, and returns the error message when that fails. */
function trySending(email: Email, isDown: boolean): string | null {
  try {
    sendEmail(email, isDown);
    return null;
  } catch (error) {
    logger.warn('Email could not be sent', { ...email, error });
    return error instanceof Error ? error.message : String(error);
  }
}

/**
 * Sends the unsent notifications of one lead and records the result of each. If saving the result
 * fails after an email went out, a retry sends that email again: better twice than never.
 */
function sendForLead(db: PrismaClient, leadId: number): Promise<NotificationSummary> {
  return inTransaction(db, async (tx) => {
    // SKIP LOCKED leaves out emails that another request is sending right now.
    const unsent = await tx.$queryRaw<Email[]>`
      SELECT lead_id AS "leadId", provider_id AS "providerId"
      FROM notifications
      WHERE lead_id = ${leadId} AND status <> 'SENT'
      ORDER BY provider_id
      FOR UPDATE SKIP LOCKED`;
    const isDown = await isMailServerDown(tx);

    const summary: NotificationSummary = { sent: 0, failed: 0 };
    for (const email of unsent) {
      const lastError = trySending(email, isDown);
      await tx.notification.update({
        where: { leadId_providerId: email },
        data: {
          status: lastError === null ? 'SENT' : 'FAILED',
          attempts: { increment: 1 },
          lastError,
        },
      });
      summary[lastError === null ? 'sent' : 'failed']++;
    }
    return summary;
  });
}

/**
 * Notifies the providers of a lead. It never throws, because the lead is already saved and
 * assigned. Whatever is not sent stays in the database for a retry.
 */
export async function notifyProviders(db: PrismaClient, leadId: number): Promise<void> {
  try {
    await sendForLead(db, leadId);
  } catch (error) {
    logger.error('Providers could not be notified', { leadId, error });
  }
}

/** Sends every notification that is not sent yet. It never touches leads or assignments. */
export async function retryNotifications(db: PrismaClient): Promise<NotificationSummary> {
  const leads = await db.notification.findMany({
    where: { status: { not: 'SENT' } },
    distinct: ['leadId'],
    orderBy: { leadId: 'asc' },
    select: { leadId: true },
  });

  const total: NotificationSummary = { sent: 0, failed: 0 };
  for (const { leadId } of leads) {
    const { sent, failed } = await sendForLead(db, leadId);
    total.sent += sent;
    total.failed += failed;
  }
  return total;
}
