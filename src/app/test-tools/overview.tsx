import type { ReactNode } from 'react';
import type { loadOverview } from '@/server/test-tools/load-overview';
import styles from './test-tools.module.css';

type OverviewData = Awaited<ReturnType<typeof loadOverview>>;

export function Overview({ overview }: { overview: OverviewData }) {
  const { providers, pendingLeads, pendingCount, unsentNotifications, unsentCount, events } =
    overview;

  return (
    <>
      <DataTable
        title="Provider quotas"
        columns={['Provider', 'Monthly quota', 'Remaining', 'Active', 'Subscription']}
        rows={providers.map((provider) => [
          provider.name,
          provider.monthlyQuota,
          provider.remainingQuota,
          provider.isActive ? 'Yes' : 'No',
          provider.subscribedAt ? 'Active' : 'Not active',
        ])}
      />
      <DataTable
        title={`Pending lead allocations (${pendingCount})`}
        columns={['Lead', 'Service', 'Customer', 'Mobile number', 'Reason']}
        rows={pendingLeads.map((lead) => [
          lead.id,
          lead.serviceId,
          lead.customerName,
          lead.mobileNumber,
          lead.pendingReason,
        ])}
      />
      <DataTable
        title={`Unsent notifications (${unsentCount})`}
        columns={['Lead', 'Provider', 'Status', 'Attempts', 'Last error']}
        rows={unsentNotifications.map((notification) => [
          notification.leadId,
          notification.providerId,
          notification.status,
          notification.attempts,
          notification.lastError,
        ])}
      />
      <DataTable
        title="Payment event history (latest first)"
        columns={['Event', 'Type', 'Provider', 'Result', 'Times received']}
        rows={events.map((event) => [
          event.id,
          event.type,
          event.payment.providerId,
          event.result,
          event.deliveries,
        ])}
      />
    </>
  );
}

interface DataTableProps {
  title: string;
  columns: string[];
  rows: ReactNode[][];
}

function DataTable({ title, columns, rows }: DataTableProps) {
  return (
    <section className={styles.data} aria-label={title}>
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p>None.</p>
      ) : (
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, row) => (
              <tr key={row}>
                {cells.map((cell, column) => (
                  <td key={column}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
