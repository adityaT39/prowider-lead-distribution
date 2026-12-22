'use client';

import { useState } from 'react';
import { EMPTY_QUERY, type DashboardQuery } from '@/lib/dashboard-query';
import type { DashboardProvider } from '@/server/dashboard';
import styles from './dashboard.module.css';
import { ProviderSection } from './provider-section';
import { useLiveDashboard } from './use-live-dashboard';

interface DashboardProps {
  services: { id: number; name: string }[];
  initialProviders: DashboardProvider[];
}

export function Dashboard({ services, initialProviders }: DashboardProps) {
  const [query, setQuery] = useState<DashboardQuery>(EMPTY_QUERY);
  const { providers, isLive } = useLiveDashboard(query, initialProviders);

  /** A new filter gives a new list, so every provider returns to its first page. */
  const changeFilter = (filter: Partial<Pick<DashboardQuery, 'search' | 'serviceId'>>) =>
    setQuery((current) => ({ ...current, ...filter, pages: {} }));

  const changePage = (providerId: number, page: number) =>
    setQuery((current) => ({ ...current, pages: { ...current.pages, [providerId]: page } }));

  const isFiltered = query.search.trim() !== '' || query.serviceId !== null;

  return (
    <>
      <div className={styles.filters} role="search">
        <label>
          Search leads
          <input
            type="search"
            placeholder="Name, mobile, city or description"
            maxLength={100}
            value={query.search}
            onChange={(event) => changeFilter({ search: event.target.value })}
          />
        </label>
        <label>
          Service
          <select
            value={query.serviceId ?? ''}
            onChange={(event) => changeFilter({ serviceId: Number(event.target.value) || null })}
          >
            <option value="">All services</option>
            {services.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p role="status">
          {isLive ? 'Updates automatically' : 'Connection lost. Trying again every few seconds.'}
        </p>
      </div>
      {providers.map((provider) => (
        <ProviderSection
          key={provider.id}
          provider={provider}
          isFiltered={isFiltered}
          onPageChange={(page) => changePage(provider.id, page)}
        />
      ))}
    </>
  );
}
