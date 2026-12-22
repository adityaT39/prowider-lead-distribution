import { useEffect, useRef, useState } from 'react';
import { toSearchParams, type DashboardQuery } from '@/lib/dashboard-query';
import type { DashboardProvider } from '@/server/dashboard';

const POLL_INTERVAL_MS = 3_000;
/** Short wait after the query changes, so typing does not send a request for every letter. */
const QUERY_DELAY_MS = 250;

async function fetchDashboard(
  query: DashboardQuery,
  signal: AbortSignal,
): Promise<DashboardProvider[]> {
  const response = await fetch(`/api/dashboard?${toSearchParams(query)}`, { signal });
  if (!response.ok) throw new Error(`The dashboard request returned ${response.status}.`);
  const body: { providers: DashboardProvider[] } = await response.json();
  return body.providers;
}

/**
 * Keeps the dashboard current by asking the server every few seconds. It stops while the browser
 * tab is hidden, and refreshes as soon as the tab is visible again.
 */
export function useLiveDashboard(query: DashboardQuery, initialProviders: DashboardProvider[]) {
  const [providers, setProviders] = useState(initialProviders);
  const [isLive, setIsLive] = useState(true);
  const isFirstQuery = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    let isLoading = false;

    async function refresh() {
      if (document.hidden || isLoading) return;
      isLoading = true;
      try {
        const latest = await fetchDashboard(query, signal);
        if (signal.aborted) return;
        setProviders(latest);
        setIsLive(true);
      } catch {
        if (signal.aborted) return;
        setIsLive(false);
      }
      isLoading = false;
      schedule(POLL_INTERVAL_MS);
    }

    function schedule(delay: number) {
      clearTimeout(timer);
      timer = setTimeout(refresh, delay);
    }

    const refreshNow = () => schedule(0);
    document.addEventListener('visibilitychange', refreshNow);
    schedule(isFirstQuery.current ? POLL_INTERVAL_MS : QUERY_DELAY_MS);
    isFirstQuery.current = false;

    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshNow);
    };
  }, [query]);

  return { providers, isLive };
}
