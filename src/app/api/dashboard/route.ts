import { getDb } from '@/lib/db';
import { parseDashboardQuery } from '@/lib/dashboard-query';
import { logger } from '@/lib/logger';
import { loadDashboard } from '@/server/dashboard';

export async function GET(request: Request): Promise<Response> {
  const query = parseDashboardQuery(new URL(request.url).searchParams);
  try {
    const providers = await loadDashboard(getDb(), query);
    return Response.json({ providers }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    logger.error('Dashboard could not be loaded', { error });
    return Response.json({ message: 'The dashboard could not be loaded.' }, { status: 500 });
  }
}
