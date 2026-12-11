/** Local calendar day as yyyy-mm-dd. */
export function dayKey(date: Date) {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}

/** The local day `offset` days before today (0 = today, -1 = tomorrow). */
export function daysAgo(offset: number) {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
}
