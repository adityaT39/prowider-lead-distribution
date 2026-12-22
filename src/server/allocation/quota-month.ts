const monthInIndia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
});

/** The calendar month that quotas are counted in, as YYYY-MM in Indian time. */
export function quotaMonthOf(date: Date): string {
  return monthInIndia.format(date);
}

interface ProviderQuota {
  monthlyQuota: number;
  quotaUsed: number;
  quotaMonth: string;
}

/** Leads a provider can still receive in `month`. Use from an earlier month no longer counts. */
export function remainingQuotaIn(month: string, provider: ProviderQuota): number {
  const isCurrent = provider.quotaMonth >= month;
  return provider.monthlyQuota - (isCurrent ? provider.quotaUsed : 0);
}
