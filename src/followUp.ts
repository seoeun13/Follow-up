import type { Contact } from './supabase'
import { daysSince } from './dates'

const OVERDUE_DAYS = 3

/** Follow-up date is today or earlier and not done yet. */
export function isDue(c: Contact): boolean {
  return !c.followed_up && !!c.follow_up_date && daysSince(c.follow_up_date) >= 0
}

/**
 * "Needs follow-up": with a follow-up date, when that date has arrived;
 * without one, when the meeting was more than 3 days ago.
 */
export function needsFollowUp(c: Contact): boolean {
  if (c.followed_up) return false
  if (c.follow_up_date) return daysSince(c.follow_up_date) >= 0
  return daysSince(c.met_date) > OVERDUE_DAYS
}

/** Needs follow-up first, then important, then newest meeting. */
export function sortContacts(list: Contact[]): Contact[] {
  return [...list].sort((a, b) => {
    const o = Number(needsFollowUp(b)) - Number(needsFollowUp(a))
    if (o !== 0) return o
    const p = Number(b.is_priority) - Number(a.is_priority)
    if (p !== 0) return p
    if (a.met_date !== b.met_date) return a.met_date < b.met_date ? 1 : -1
    return a.created_at < b.created_at ? 1 : -1
  })
}
