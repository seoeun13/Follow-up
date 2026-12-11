import { useState, type FormEvent } from 'react'
import type { Contact } from './supabase'
import { useI18n } from './i18n'
import TagInput from './TagInput'
import FollowUpPicker from './FollowUpPicker'
import { normalizeTags } from './tags'
import { daysSince, formatShortDate, timestampToLocalDate } from './dates'
import { buildIcs, downloadIcs } from './ics'

export type ContactEdit = Pick<
  Contact,
  'name' | 'met_at' | 'note' | 'linkedin_url' | 'met_date' | 'tags' | 'follow_up_date'
>

type Props = {
  contact: Contact
  needsFollowUp: boolean
  tagSuggestions: string[]
  onToggleFollowUp: () => void
  onTogglePriority: () => void
  onUpdate: (fields: ContactEdit) => Promise<boolean>
  onDelete: () => void
}

export default function ContactCard({
  contact: c,
  needsFollowUp,
  tagSuggestions,
  onToggleFollowUp,
  onTogglePriority,
  onUpdate,
  onDelete,
}: Props) {
  const { t, tf, lang } = useI18n()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [metAt, setMetAt] = useState('')
  const [note, setNote] = useState('')
  const [linkedin, setLinkedin] = useState('')
  const [metDate, setMetDate] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')

  function startEdit() {
    setName(c.name)
    setMetAt(c.met_at ?? '')
    setNote(c.note ?? '')
    setLinkedin(c.linkedin_url ?? '')
    setMetDate(c.met_date.slice(0, 10))
    setTags(c.tags ?? [])
    setTagDraft('')
    setFollowUpDate(c.follow_up_date?.slice(0, 10) ?? '')
    setEditing(true)
  }

  async function onSave(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !metDate) return
    setSaving(true)
    const ok = await onUpdate({
      name: name.trim(),
      met_at: metAt.trim() || null,
      note: note.trim() || null,
      linkedin_url: linkedin.trim() || null,
      met_date: metDate,
      tags: normalizeTags([...tags, tagDraft]),
      follow_up_date: followUpDate || null,
    })
    setSaving(false)
    if (ok) setEditing(false)
  }

  function addToCalendar() {
    if (!c.follow_up_date) return
    const description = [
      c.met_at ? `${t('icsMetAt')}: ${c.met_at}` : '',
      c.note ? `${t('icsNote')}: ${c.note}` : '',
      c.linkedin_url ?? '',
    ]
      .filter(Boolean)
      .join('\n')
    const ics = buildIcs({
      uid: `${c.id}-${c.follow_up_date.slice(0, 10)}@followup`,
      date: c.follow_up_date,
      summary: tf('icsSummary', { name: c.name }),
      description,
    })
    downloadIcs(`followup-${c.name}-${c.follow_up_date.slice(0, 10)}`, ics)
  }

  if (editing) {
    return (
      <li className="card">
        <form className="edit-form" onSubmit={onSave}>
          <input placeholder={t('name')} value={name} onChange={(e) => setName(e.target.value)} required />
          <input placeholder={t('metAt')} value={metAt} onChange={(e) => setMetAt(e.target.value)} />
          <input placeholder={t('note')} value={note} onChange={(e) => setNote(e.target.value)} />
          <input type="url" placeholder={t('linkedin')} value={linkedin} onChange={(e) => setLinkedin(e.target.value)} />
          <label className="field">
            <span>{t('metDate')}</span>
            <input type="date" value={metDate} onChange={(e) => setMetDate(e.target.value)} required />
          </label>
          <TagInput
            tags={tags}
            onChange={setTags}
            draft={tagDraft}
            onDraftChange={setTagDraft}
            suggestions={tagSuggestions}
          />
          <FollowUpPicker value={followUpDate} onChange={setFollowUpDate} />
          <div className="row">
            <button type="submit" disabled={saving || !name.trim() || !metDate}>
              {saving ? t('saving') : t('save')}
            </button>
            <button type="button" className="secondary" disabled={saving} onClick={() => setEditing(false)}>
              {t('cancel')}
            </button>
          </div>
        </form>
      </li>
    )
  }

  // Follow-up date pill: highlighted when due today or late (and not done yet).
  let due: { cls: string; parts: string[] } | null = null
  if (c.follow_up_date) {
    const late = daysSince(c.follow_up_date)
    const dateText = formatShortDate(c.follow_up_date, lang)
    if (c.followed_up) due = { cls: 'due-done', parts: [dateText] }
    else if (late === 0) due = { cls: 'due-now', parts: [t('dueToday'), dateText] }
    else if (late > 0) due = { cls: 'due-now', parts: [tf('dueLate', { n: late }), dateText] }
    else due = { cls: 'due-later', parts: [dateText, tf('dueIn', { n: -late })] }
  }

  return (
    <li
      className={`card contact${needsFollowUp ? ' overdue' : ''}${c.is_priority ? ' priority' : ''}${c.followed_up ? ' done' : ''}`}
    >
      <div className="contact-main">
        <div className="contact-body">
          <div className="contact-top">
            <strong>{c.name}</strong>
            {needsFollowUp && <span className="badge">⚠ {t('needsFollowUp')}</span>}
          </div>
          <div className="muted small">
            {c.met_date.slice(0, 10)}
            {c.met_at && ` · ${c.met_at}`}
          </div>
          {due && (
            <div
              className={`due ${due.cls}`}
              title={t('followUpDate')}
              aria-label={`${t('followUpDate')}: ${due.parts.join(', ')}`}
            >
              {due.parts.map((part, i) => (
                <span key={i} className="nowrap" aria-hidden="true">
                  {i === 0 ? '📅 ' : ' · '}
                  {part}
                </span>
              ))}
            </div>
          )}
          {c.note && <p className="note">{c.note}</p>}
          {c.tags?.length > 0 && (
            <div className="chips">
              {c.tags.map((tag) => (
                <span key={tag} className="chip small-chip">
                  #{tag}
                </span>
              ))}
            </div>
          )}
          {c.linkedin_url && (
            <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="small">
              LinkedIn
            </a>
          )}
          {c.last_followed_up_at && (
            <div className="muted small">
              ✓ {t('lastFollowedUp')}: {timestampToLocalDate(c.last_followed_up_at)}
            </div>
          )}
        </div>
        <div className="contact-toggles">
          <button
            className={`star${c.is_priority ? ' on' : ''}`}
            onClick={onTogglePriority}
            aria-pressed={c.is_priority}
            aria-label={c.is_priority ? t('unmarkPriority') : t('markPriority')}
            title={c.is_priority ? t('unmarkPriority') : t('markPriority')}
          >
            ★
          </button>
          <button
            className={`check${c.followed_up ? ' on' : ''}`}
            onClick={onToggleFollowUp}
            aria-pressed={c.followed_up}
            aria-label={c.followed_up ? t('unmarkDone') : t('markDone')}
            title={c.followed_up ? t('done') : t('notDone')}
          >
            ✓
          </button>
        </div>
      </div>
      <div className="contact-actions">
        {c.follow_up_date && (
          <button className="link cal" onClick={addToCalendar}>
            📅 {t('addToCalendar')}
          </button>
        )}
        <button className="link" onClick={startEdit}>
          {t('edit')}
        </button>
        <button className="link danger" onClick={onDelete}>
          {t('delete')}
        </button>
      </div>
    </li>
  )
}
