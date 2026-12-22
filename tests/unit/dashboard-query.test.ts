import { expect, it } from 'vitest';
import { EMPTY_QUERY, parseDashboardQuery, toSearchParams } from '@/lib/dashboard-query';

it('survives the trip through the URL', () => {
  const query = { search: 'Pune & 100%', serviceId: 2, pages: { 1: 3, 8: 2 } };

  expect(parseDashboardQuery(toSearchParams(query))).toEqual(query);
  expect(parseDashboardQuery(toSearchParams(EMPTY_QUERY))).toEqual(EMPTY_QUERY);
});

it.each([
  'serviceId=abc',
  'serviceId=-1',
  'page-1=0',
  'page-1=1.5',
  'page-x=2',
  'search=%20',
  'search=a%00b',
])('ignores the invalid parameter %s', (parameters) => {
  expect(parseDashboardQuery(new URLSearchParams(parameters))).toEqual(EMPTY_QUERY);
});
