import { expect, it } from 'vitest';
import { quotaMonthOf } from '@/server/allocation/quota-month';

it.each([
  { time: '2026-12-31T18:29:59Z', month: '2026-12' },
  { time: '2026-12-31T18:30:00Z', month: '2027-01' },
])('counts $time in $month, because months change at midnight in India', ({ time, month }) => {
  expect(quotaMonthOf(new Date(time))).toBe(month);
});
