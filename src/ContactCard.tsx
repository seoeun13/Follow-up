import { useState, type FormEvent } from 'react'
import type { Contact } from './supabase'
import { useI18n } from './i18n'
import TagInput from './TagInput'
import { normalizeTags } from './tags'

export type ContactEdit = Pick<Contact, 'name' | 'met_at' | 'note' | 'linkedin_url' | 'met_date' | 'tags'>

type Props = {
  contact: Contact
  overdue: boolean
  onToggleFollowUp: () => void
  onTogglePriority: () => void
  onUpdate: (fields: ContactEdit) => Promise<boolean>
  onDelete: () => void
}

export default function ContactCard({
  contact: c,
  overdue,
  onToggleFollowUp,
  onTogglePriority,
  onUpdate,
  onDelete,
}: Props) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [metAt, setMetAt] = useState('')
  const [note, setNote] = useState('')
  const [linkedin, setLinkedin] = useState('')
  const [metDate, setMetDate] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')

  function startEdit() {
    setName(c.name)
    setMetAt(c.met_at ?? '')
    setNote(c.note ?? '')
    setLinkedin(c.linkedin_url ?? '')
    setMetDate(c.met_date.slice(0, 10))
    setTags(c.tags ?? [])
    setTagDraft('')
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
    })
    setSaving(false)
    if (ok) setEditing(false)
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
          <TagInput tags={tags} onChange={setTags} draft={tagDraft} onDraftChange={setTagDraft} />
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

  return (
    <li
      className={`card contact${overdue ? ' overdue' : ''}${c.is_priority ? ' priority' : ''}${c.followed_up ? ' done' : ''}`}
    >
      <div className="contact-main">
        <div className="contact-body">
          <div className="contact-top">
            <strong>{c.name}</strong>
            {overdue && <span className="badge">⚠ {t('needsFollowUp')}</span>}
          </div>
          <div className="muted small">
            {c.met_date.slice(0, 10)}
            {c.met_at && ` · ${c.met_at}`}
          </div>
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
