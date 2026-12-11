export const MAX_TAGS = 10

/** Trim, strip leading '#', lowercase. Returns '' for empty input. */
export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').trim().toLowerCase()
}

/** Normalize, drop empties and duplicates, cap at MAX_TAGS. */
export function normalizeTags(list: string[]): string[] {
  const out: string[] = []
  for (const raw of list) {
    const tag = normalizeTag(raw)
    if (tag && !out.includes(tag)) out.push(tag)
    if (out.length >= MAX_TAGS) break
  }
  return out
}
