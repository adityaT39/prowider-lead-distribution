const monthInIndia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
});

/** The calendar month that quotas are counted in, as YYYY-MM in Indian time. */
export function quotaMonthOf(date: Date): string {
  return monthInIndia.format(date);
}
