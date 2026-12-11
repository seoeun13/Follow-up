import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { supabase, type Contact } from './supabase'
import { useI18n, type MsgKey } from './i18n'
import { daysSince, todayLocal } from './dates'
import ContactCard, { type ContactEdit } from './ContactCard'
import TagInput from './TagInput'
import { normalizeTags } from './tags'
import { cardToNote, scanBusinessCard, ScanError } from './scanCard'

const OVERDUE_DAYS = 3

const isOverdue = (c: Contact) => !c.followed_up && daysSince(c.met_date) > OVERDUE_DAYS

function sortContacts(list: Contact[]): Contact[] {
  return [...list].sort((a, b) => {
    const o = Number(isOverdue(b)) - Number(isOverdue(a))
    if (o !== 0) return o
    const p = Number(b.is_priority) - Number(a.is_priority)
    if (p !== 0) return p
    if (a.met_date !== b.met_date) return a.met_date < b.met_date ? 1 : -1
    return a.created_at < b.created_at ? 1 : -1
  })
}

type Err = { key: MsgKey; detail: string }

export default function Contacts() {
  const { t } = useI18n()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<Err | null>(null)
  const [priorityOnly, setPriorityOnly] = useState(false)
  const [selectedTags, setSelectedTags] = useState<string[]>([])

  const [name, setName] = useState('')
  const [metAt, setMetAt] = useState('')
  const [note, setNote] = useState('')
  const [linkedin, setLinkedin] = useState('')
  const [metDate, setMetDate] = useState(todayLocal)
  const [isPriority, setIsPriority] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<Err | null>(null)
  const [scanning, setScanning] = useState(false)
  const [scanMsg, setScanMsg] = useState<{ key: MsgKey; ok: boolean } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    supabase
      .from('contacts')
      .select('*')
      .order('met_date', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        setLoading(false)
        if (error) setListError({ key: 'loadError', detail: error.message })
        else setContacts(data as Contact[])
      })
  }, [])

  const patchLocal = (id: string, fields: Partial<Contact>) =>
    setContacts((prev) => prev.map((x) => (x.id === id ? { ...x, ...fields } : x)))

  async function onScan(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // drop the file reference; the image is only used for this scan
    if (!file) return
    setScanning(true)
    setScanMsg(null)
    try {
      const card = await scanBusinessCard(file)
      if (card.name) setName(card.name)
      const line = cardToNote(card)
      if (line) setNote(line)
      setScanMsg({ key: 'scanFilled', ok: true })
    } catch (err) {
      setScanMsg({ key: err instanceof ScanError ? err.key : 'scanErrFailed', ok: false })
    } finally {
      setScanning(false)
    }
  }

  async function onSave(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !metDate) return
    setSaving(true)
    setSaveError(null)
    const { data, error } = await supabase
      .from('contacts')
      .insert({
        name: name.trim(),
        met_at: metAt.trim() || null,
        note: note.trim() || null,
        linkedin_url: linkedin.trim() || null,
        met_date: metDate,
        followed_up: false,
        is_priority: isPriority,
        tags: normalizeTags([...tags, tagDraft]),
      })
      .select()
      .single()
    setSaving(false)
    if (error) return setSaveError({ key: 'saveError', detail: error.message })
    setContacts((prev) => [data as Contact, ...prev])
    setName('')
    setMetAt('')
    setNote('')
    setLinkedin('')
    setMetDate(todayLocal())
    setIsPriority(false)
    setTags([])
    setTagDraft('')
    setScanMsg(null)
  }

  async function toggleField(c: Contact, field: 'followed_up' | 'is_priority', errKey: MsgKey) {
    const next = !c[field]
    setListError(null)
    patchLocal(c.id, { [field]: next })
    const { error } = await supabase.from('contacts').update({ [field]: next }).eq('id', c.id)
    if (error) {
      patchLocal(c.id, { [field]: !next })
      setListError({ key: errKey, detail: error.message })
    }
  }

  async function updateContact(c: Contact, fields: ContactEdit): Promise<boolean> {
    setListError(null)
    const { error } = await supabase.from('contacts').update(fields).eq('id', c.id)
    if (error) {
      setListError({ key: 'updateError', detail: error.message })
      return false
    }
    patchLocal(c.id, fields)
    return true
  }

  async function deleteContact(c: Contact) {
    if (!window.confirm(t('confirmDelete'))) return
    setListError(null)
    const { error } = await supabase.from('contacts').delete().eq('id', c.id)
    if (error) return setListError({ key: 'deleteError', detail: error.message })
    setContacts((prev) => prev.filter((x) => x.id !== c.id))
  }

  // Tag counts across all contacts, most used first.
  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of contacts) for (const tag of c.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [contacts])

  // Ignore selected tags that no longer exist (e.g. after an edit or delete).
  const activeTags = selectedTags.filter((tag) => tagCounts.some(([x]) => x === tag))

  const toggleTag = (tag: string) =>
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]))

  const visible = sortContacts(
    contacts.filter(
      (c) =>
        (!priorityOnly || c.is_priority) &&
        activeTags.every((tag) => (c.tags ?? []).includes(tag)),
    ),
  )

  return (
    <>
      <form className="card form" onSubmit={onSave}>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={onScan}
          hidden
        />
        <button
          type="button"
          className="secondary scan-btn"
          onClick={() => fileRef.current?.click()}
          disabled={scanning}
        >
          {scanning ? (
            <>
              <span className="spinner" aria-hidden="true" /> {t('scanning')}
            </>
          ) : (
            t('scanCard')
          )}
        </button>
        {scanMsg && <p className={scanMsg.ok ? 'notice' : 'error'}>{t(scanMsg.key)}</p>}
        <input placeholder={t('name')} value={name} onChange={(e) => setName(e.target.value)} required />
        <input placeholder={t('metAt')} value={metAt} onChange={(e) => setMetAt(e.target.value)} />
        <input placeholder={t('note')} value={note} onChange={(e) => setNote(e.target.value)} />
        <input
          type="url"
          placeholder={t('linkedin')}
          value={linkedin}
          onChange={(e) => setLinkedin(e.target.value)}
        />
        <label className="field">
          <span>{t('metDate')}</span>
          <input type="date" value={metDate} onChange={(e) => setMetDate(e.target.value)} required />
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={isPriority} onChange={(e) => setIsPriority(e.target.checked)} />
          <span>★ {t('priority')}</span>
        </label>
        <TagInput tags={tags} onChange={setTags} draft={tagDraft} onDraftChange={setTagDraft} />
        {saveError && <p className="error">{t(saveError.key)}: {saveError.detail}</p>}
        <button type="submit" disabled={saving || !name.trim() || !metDate}>
          {saving ? t('saving') : t('save')}
        </button>
      </form>

      <div className="toolbar">
        <button
          className={`pill filter${priorityOnly ? ' on' : ''}`}
          onClick={() => setPriorityOnly((v) => !v)}
          aria-pressed={priorityOnly}
        >
          ★ {t('priorityOnly')}
        </button>
      </div>

      {tagCounts.length > 0 && (
        <div className="chips tag-filter" role="group" aria-label={t('tagFilterLabel')}>
          <button
            className={`chip filter-chip${activeTags.length === 0 ? ' on' : ''}`}
            onClick={() => setSelectedTags([])}
            aria-pressed={activeTags.length === 0}
          >
            {t('allTags')}
          </button>
          {tagCounts.map(([tag, count]) => {
            const on = activeTags.includes(tag)
            return (
              <button
                key={tag}
                className={`chip filter-chip${on ? ' on' : ''}`}
                onClick={() => toggleTag(tag)}
                aria-pressed={on}
              >
                #{tag} <span className="count">{count}</span>
              </button>
            )
          })}
        </div>
      )}

      {listError && <p className="error">{t(listError.key)}: {listError.detail}</p>}
      {loading ? (
        <p className="muted">{t('loading')}</p>
      ) : visible.length === 0 ? (
        !listError && (
          <p className="muted empty">
            {activeTags.length > 0 ? t('emptyFiltered') : priorityOnly ? t('emptyPriority') : t('empty')}
          </p>
        )
      ) : (
        <ul className="list">
          {visible.map((c) => (
            <ContactCard
              key={c.id}
              contact={c}
              overdue={isOverdue(c)}
              onToggleFollowUp={() => toggleField(c, 'followed_up', 'toggleError')}
              onTogglePriority={() => toggleField(c, 'is_priority', 'priorityError')}
              onUpdate={(fields) => updateContact(c, fields)}
              onDelete={() => deleteContact(c)}
            />
          ))}
        </ul>
      )}
    </>
  )
}
