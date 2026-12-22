import type { Metadata } from 'next';
import { EMPTY_QUERY } from '@/lib/dashboard-query';
import { getDb } from '@/lib/db';
import { loadDashboard } from '@/server/dashboard';
import { listServices } from '@/server/services';
import { Dashboard } from './dashboard';
import styles from './dashboard.module.css';

export const metadata: Metadata = { title: 'Provider dashboard | Prowider' };
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const db = getDb();
  const [services, providers] = await Promise.all([
    listServices(db),
    loadDashboard(db, EMPTY_QUERY),
  ]);

  return (
    <main className={styles.main}>
      <h1>Provider dashboard</h1>
      <Dashboard services={services} initialProviders={providers} />
    </main>
  );
}
