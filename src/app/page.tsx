import { getDb } from '@/lib/db';
import { listProviders } from '@/server/providers';
import styles from './page.module.css';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const providers = await listProviders(getDb());

  return (
    <main className={styles.main}>
      <h1>Prowider</h1>
      <p className={styles.lead}>Customer enquiries, delivered automatically to three providers.</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Provider</th>
            <th scope="col">Services offered</th>
            <th scope="col">Monthly quota</th>
          </tr>
        </thead>
        <tbody>
          {providers.map((provider) => (
            <tr key={provider.id}>
              <td>{provider.name}</td>
              <td>{provider.serviceNames.join(', ')}</td>
              <td>{provider.monthlyQuota}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
