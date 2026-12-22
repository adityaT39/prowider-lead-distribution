import type { Metadata } from 'next';
import { getDb } from '@/lib/db';
import { listServices } from '@/server/services';
import { EnquiryForm } from './enquiry-form';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Request a service | Prowider' };
export const dynamic = 'force-dynamic';

export default async function RequestServicePage() {
  const services = await listServices(getDb());

  return (
    <main className={styles.main}>
      <h1>Request a service</h1>
      <p className={styles.lead}>Tell us what you need, and we will pass it to three providers.</p>
      <EnquiryForm services={services} />
    </main>
  );
}
