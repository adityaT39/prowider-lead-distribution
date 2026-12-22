import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { checkHealth } from '@/server/health';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  const version = process.env.VERCEL_GIT_COMMIT_SHA ?? 'local';
  try {
    const report = await checkHealth(getDb());
    return Response.json({ status: 'ok', version, ...report });
  } catch (error) {
    logger.error('Health check failed', { error });
    return Response.json({ status: 'error', version }, { status: 503 });
  }
}
