import type { Metadata } from 'next';
import { getDb } from '@/lib/db';
import { hasAccess } from '@/server/test-tools/access';
import { loadOverview } from '@/server/test-tools/load-overview';
import { Overview } from './overview';
import { SignInForm } from './sign-in-form';
import styles from './test-tools.module.css';
import { ToolPanel } from './tool-panel';

export const metadata: Metadata = { title: 'Test tools | Prowider' };
export const dynamic = 'force-dynamic';
/** Twenty simultaneous leads wait for each other, so the tools get more time than other pages. */
export const maxDuration = 60;

export default async function TestToolsPage() {
  const isSignedIn = await hasAccess();

  return (
    <main className={styles.main}>
      <h1>Test tools</h1>
      {isSignedIn ? <Tools /> : <SignInForm />}
    </main>
  );
}

async function Tools() {
  const overview = await loadOverview(getDb());
  const providers = overview.providers.map(({ id, name }) => ({ id, name }));

  return (
    <>
      <ToolPanel providers={providers} isMailServerDown={overview.isMailServerDown} />
      <Overview overview={overview} />
    </>
  );
}
