import { z } from 'zod';
import { isStorableText } from './storable-text';

/** What the dashboard shows: the filters apply to every provider, and each has its own page. */
export interface DashboardQuery {
  search: string;
  serviceId: number | null;
  /** Page number by provider id. A provider that is not listed shows its first page. */
  pages: Record<number, number>;
}

export const EMPTY_QUERY: DashboardQuery = { search: '', serviceId: null, pages: {} };

const PAGE_PARAMETER = /^page-(\d{1,9})$/;
const positiveInteger = z.coerce.number().int().positive().max(1_000_000);

/** Writes the query as URL parameters, for example `search=pune&serviceId=1&page-3=2`. */
export function toSearchParams({ search, serviceId, pages }: DashboardQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (serviceId !== null) params.set('serviceId', String(serviceId));
  for (const [providerId, page] of Object.entries(pages)) {
    params.set(`page-${providerId}`, String(page));
  }
  return params;
}

/** Reads URL parameters, ignoring any that are not valid. */
export function parseDashboardQuery(params: URLSearchParams): DashboardQuery {
  const pages: Record<number, number> = {};
  for (const [name, value] of params) {
    const providerId = PAGE_PARAMETER.exec(name)?.[1];
    const page = positiveInteger.safeParse(value);
    if (providerId && page.success) pages[Number(providerId)] = page.data;
  }
  const search = (params.get('search') ?? '').trim().slice(0, 100);
  return {
    search: isStorableText(search) ? search : '',
    serviceId: positiveInteger.safeParse(params.get('serviceId')).data ?? null,
    pages,
  };
}
