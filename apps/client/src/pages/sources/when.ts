const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "2:40 PM" today, "Dec 9, 2:40 PM" on another day. */
export function when(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (sameDay(date, now)) return time;
  return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
}
