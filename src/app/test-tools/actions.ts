'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { retryPendingLeads } from '@/server/allocation/retry-pending-leads';
import { setMailServerDown } from '@/server/notifications/mail-server';
import { retryNotifications } from '@/server/notifications/notify-providers';
import { hasAccess, requestAccess } from '@/server/test-tools/access';
import { generateLeads } from '@/server/test-tools/generate-leads';
import { simulatePayment } from '@/server/test-tools/simulate-payment';
import type { ToolResult } from '@/server/test-tools/tool-result';

export async function signIn(_previous: string | null, form: FormData): Promise<string | null> {
  const isCorrect = await requestAccess(String(form.get('password') ?? ''));
  return isCorrect ? null : 'This password is not correct.';
}

const toolSchema = z.object({
  tool: z.enum([
    'generate-1',
    'generate-10',
    'generate-20',
    'payment-success',
    'payment-failure',
    'payment-duplicate',
    'payment-invalid-signature',
    'mail-down',
    'mail-up',
    'retry-allocations',
    'retry-notifications',
  ]),
  /** Zero means all services in turn. */
  serviceId: z.coerce.number().int().min(0).max(3),
  providerId: z.coerce.number().int().min(1).max(8),
});

type ToolRequest = z.infer<typeof toolSchema>;

async function setMailServer(isDown: boolean): Promise<ToolResult> {
  await setMailServerDown(getDb(), isDown);
  return {
    title: isDown ? 'The mail server is down' : 'The mail server works again',
    ok: true,
    details: [
      isDown
        ? 'Emails for new leads will fail. Generate a lead to see its notifications fail.'
        : 'Failed notifications can now be retried.',
    ],
  };
}

async function retryAllocations(): Promise<ToolResult> {
  const { allocated, stillPending, failed } = await retryPendingLeads(getDb());
  return {
    title: 'Pending leads retried',
    ok: failed === 0,
    details: [`${allocated} allocated, ${stillPending} still pending, ${failed} errors`],
  };
}

async function retryEmails(): Promise<ToolResult> {
  const { sent, failed } = await retryNotifications(getDb());
  return {
    title: 'Failed notifications retried',
    ok: failed === 0,
    details: [`${sent} sent, ${failed} failed`, 'No lead assignment was created or changed.'],
  };
}

function run({ tool, serviceId, providerId }: ToolRequest): Promise<ToolResult> {
  const db = getDb();
  switch (tool) {
    case 'generate-1':
      return generateLeads(db, 1, serviceId || null);
    case 'generate-10':
      return generateLeads(db, 10, serviceId || null);
    case 'generate-20':
      return generateLeads(db, 20, serviceId || null);
    case 'payment-success':
      return simulatePayment(db, 'success', providerId);
    case 'payment-failure':
      return simulatePayment(db, 'failure', providerId);
    case 'payment-duplicate':
      return simulatePayment(db, 'duplicate', providerId);
    case 'payment-invalid-signature':
      return simulatePayment(db, 'invalid-signature', providerId);
    case 'mail-down':
      return setMailServer(true);
    case 'mail-up':
      return setMailServer(false);
    case 'retry-allocations':
      return retryAllocations();
    case 'retry-notifications':
      return retryEmails();
  }
}

/** Runs the tool whose button was pressed. Anyone can call an action, so it checks access first. */
export async function runTool(form: FormData): Promise<ToolResult> {
  if (!(await hasAccess())) {
    return { title: 'Access denied', ok: false, details: ['Reload the page and sign in again.'] };
  }

  const request = toolSchema.safeParse(Object.fromEntries(form));
  if (!request.success) {
    return { title: 'Unknown tool', ok: false, details: ['Reload the page and try again.'] };
  }

  const { tool } = request.data;
  try {
    const result = await run(request.data);
    logger.info('Test tool finished', { tool, title: result.title, ok: result.ok });
    refresh();
    return result;
  } catch (error) {
    logger.error('Test tool failed', { tool, error });
    return { title: 'The tool failed', ok: false, details: ['The server log has the cause.'] };
  }
}
