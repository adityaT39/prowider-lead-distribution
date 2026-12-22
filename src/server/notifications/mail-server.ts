import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { logger } from '@/lib/logger';

const SERVER = { id: 1 };

export interface Email {
  leadId: number;
  providerId: number;
}

/** The state is in the database, so every server instance sees the same mail server. */
export async function isMailServerDown(db: Prisma.TransactionClient): Promise<boolean> {
  const server = await db.mailServer.findUnique({ where: SERVER });
  return server?.isDown ?? false;
}

export async function setMailServerDown(db: PrismaClient, isDown: boolean): Promise<void> {
  await db.mailServer.upsert({ where: SERVER, create: { ...SERVER, isDown }, update: { isDown } });
}

/** Pretends to send an email: it only writes a log line, or throws while the server is down. */
export function sendEmail(email: Email, isDown: boolean): void {
  if (isDown) throw new Error('The mail server is not available.');
  logger.info('Email sent', { ...email });
}
