const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const longDateTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** "8 October 2026", from the ISO string a prop carries. */
export function formatDate(iso: string): string {
  return longDate.format(new Date(iso))
}

/** "12 October 2026 at 09:30", in the reader's time zone: when a scheduled post goes live. */
export function formatDateTime(iso: string): string {
  return longDateTime.format(new Date(iso))
}

/** An ISO date as a datetime-local input's value, in the reader's own time zone: "2026-10-12T09:30:00". */
export function toLocalInput(iso: string): string {
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
