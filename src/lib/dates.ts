/** A plain `YYYY-MM-DD` read as a local date, so it never shifts a day by time zone. */
function parseLocal(date: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year!, month! - 1, day!)
}

/** "Nov 5, 2026" */
export function formatDate(date: string): string {
  return parseLocal(date).toLocaleDateString(undefined, { dateStyle: 'medium' })
}

/** "Nov 5", with the year only when it isn't this one. */
export function formatShortDate(date: string, now = new Date()): string {
  const value = parseLocal(date)
  return value.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: value.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
}
