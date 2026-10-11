const format = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' })

/** "8 October 2026 at 14:05 UTC". The app stores and schedules in UTC, so the admin shows UTC too. */
export default function DateTime({ value }: { value: Date }) {
  return <time datetime={value.toISOString()}>{format.format(value)} UTC</time>
}
