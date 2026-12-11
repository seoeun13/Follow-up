const pad = (n: number) => String(n).padStart(2, '0')

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parseYmd(dateStr: string): Date {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayLocal(): string {
  return toYmd(new Date())
}

/** Local YYYY-MM-DD for today + n days. */
export function addDaysLocal(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return toYmd(d)
}

/** Whole days from dateStr to today (positive = in the past). */
export function daysSince(dateStr: string): number {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((today.getTime() - parseYmd(dateStr).getTime()) / 86_400_000)
}

/** Local YYYY-MM-DD of a timestamp (e.g. timestamptz from the DB). */
export function timestampToLocalDate(ts: string): string {
  return toYmd(new Date(ts))
}

/** Short localized date with weekday, e.g. "Mon, Dec 14". */
export function formatShortDate(dateStr: string, lang: string): string {
  return parseYmd(dateStr).toLocaleDateString(lang, { month: 'short', day: 'numeric', weekday: 'short' })
}
