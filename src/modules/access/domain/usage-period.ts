/** Monthly limits follow the calendar month in UTC. Returned as the first day, YYYY-MM-01. */
export const usagePeriod = (date: Date) => `${date.toISOString().slice(0, 7)}-01`;

export const nextPeriodStart = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
