import type { DashboardProvider } from '@/server/dashboard';
import styles from './dashboard.module.css';
import { Subscription } from './subscription';

/** A fixed time zone, so the server and the browser always show the same text. */
const indianTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

interface ProviderSectionProps {
  provider: DashboardProvider;
  isFiltered: boolean;
  onPageChange: (page: number) => void;
}

export function ProviderSection({ provider, isFiltered, onPageChange }: ProviderSectionProps) {
  const { name, leads, page, pageCount } = provider;
  const headingId = `provider-${provider.id}`;

  return (
    <section className={styles.provider} aria-labelledby={headingId}>
      <h2 id={headingId}>
        {name}
        {!provider.isActive && ' (inactive)'}
      </h2>
      <dl className={styles.facts}>
        <div>
          <dt>Services offered</dt>
          <dd>{provider.serviceNames.join(', ')}</dd>
        </div>
        <div>
          <dt>Monthly quota</dt>
          <dd>{provider.monthlyQuota}</dd>
        </div>
        <div>
          <dt>Total leads received</dt>
          <dd>{provider.totalLeads}</dd>
        </div>
        <div>
          <dt>Remaining quota</dt>
          <dd>{provider.remainingQuota}</dd>
        </div>
        <Subscription provider={provider} />
      </dl>
      {leads.length === 0 ? (
        <p className={styles.empty}>
          {isFiltered ? 'No leads match your search.' : 'No leads received yet.'}
        </p>
      ) : (
        <LeadTable leads={leads} />
      )}
      {pageCount > 1 && (
        <nav className={styles.pagination} aria-label={`${name} pages`}>
          <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            Previous
          </button>
          <span>
            Page {page} of {pageCount}
          </span>
          <button type="button" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </section>
  );
}

function LeadTable({ leads }: Pick<DashboardProvider, 'leads'>) {
  return (
    <div className={styles.tableScroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Customer name</th>
            <th scope="col">Mobile number</th>
            <th scope="col">City</th>
            <th scope="col">Service type</th>
            <th scope="col">Description</th>
            <th scope="col">Date received (IST)</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr key={lead.id}>
              <td>{lead.customerName}</td>
              <td>{lead.mobileNumber}</td>
              <td>{lead.city}</td>
              <td>{lead.serviceName}</td>
              <td>{lead.description}</td>
              <td>{indianTime.format(new Date(lead.receivedAt))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
