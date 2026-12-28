/** Time is injected so date rules can be tested without waiting for midnight. */
export interface Clock {
  /** Current instant, ISO 8601 UTC. */
  now(): string;
  /** Current calendar day at the factory, YYYY-MM-DD. */
  today(): string;
}

export function createClock(timeZone: string, currentDate: () => Date = () => new Date()): Clock {
  // en-CA formats dates as YYYY-MM-DD.
  const calendarDay = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  return {
    now: () => currentDate().toISOString(),
    today: () => calendarDay.format(currentDate()),
  };
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}
