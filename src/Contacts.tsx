import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { supabase, type Contact } from './supabase'
import { useI18n, type MsgKey } from './i18n'
import { todayLocal } from './dates'
import ContactCard, { type ContactEdit } from './ContactCard'
import TagInput from './TagInput'
import FollowUpPicker from './FollowUpPicker'
import { normalizeTags } from './tags'
import { cardToNote, scanBusinessCard, ScanError } from './scanCard'
import { isDue, needsFollowUp, sortContacts } from './followUp'
import { storageGet, storageSet } from './storage'

const LAST_MET_AT_KEY = 'followup.lastMetAt'
const SUGGESTED_TAG_COUNT = 5

type Err = { key: MsgKey; detail: string }

export default function Contacts() {
  const { t } = useI18n()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<Err | null>(null)
  const [priorityOnly, setPriorityOnly] = useState(false)
  const [dueOnly, setDueOnly] = useState(false)
  const [selectedTags, setSelectedTags] = useState<string[]>([])

  // Quick-entry form
  const [name, setName] = useState('')
  const [metAt, setMetAt] = useState(() => storageGet(LAST_MET_AT_KEY) ?? '')
  const [note, setNote] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')
  // Behind "More"
  const [showMore, setShowMore] = useState(false)
  const [linkedin, setLinkedin] = useState('')
  const [metDate, setMetDate] = useState(todayLocal)
  const [isPriority, setIsPriority] = useState(false)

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
    const place = metAt.trim()
    const { data, error } = await supabase
      .from('contacts')
      .insert({
        name: name.trim(),
        met_at: place || null,
        note: note.trim() || null,
        linkedin_url: linkedin.trim() || null,
        met_date: metDate,
        followed_up: false,
        is_priority: isPriority,
        tags: normalizeTags([...tags, tagDraft]),
        follow_up_date: followUpDate || null,
      })
      .select()
      .single()
    setSaving(false)
    if (error) return setSaveError({ key: 'saveError', detail: error.message })
    setContacts((prev) => [data as Contact, ...prev])
    // Remember the place for the next entry (people met in a row are usually at the same event).
    storageSet(LAST_MET_AT_KEY, place || null)
    setName('')
    setMetAt(place)
    setNote('')
    setTags([])
    setTagDraft('')
    setFollowUpDate('')
    setLinkedin('')
    setMetDate(todayLocal())
    setIsPriority(false)
    setScanMsg(null)
  }

  /** Optimistic update; rolls back to `previous` on error. */
  async function patchRemote(c: Contact, next: Partial<Contact>, previous: Partial<Contact>, errKey: MsgKey) {
    setListError(null)
    patchLocal(c.id, next)
    const { error } = await supabase.from('contacts').update(next).eq('id', c.id)
    if (error) {
      patchLocal(c.id, previous)
      setListError({ key: errKey, detail: error.message })
    }
  }

  function toggleFollowedUp(c: Contact) {
    const next: Partial<Contact> = c.followed_up
      ? { followed_up: false }
      : { followed_up: true, last_followed_up_at: new Date().toISOString() }
    patchRemote(c, next, { followed_up: c.followed_up, last_followed_up_at: c.last_followed_up_at }, 'toggleError')
  }

  function togglePriority(c: Contact) {
    patchRemote(c, { is_priority: !c.is_priority }, { is_priority: c.is_priority }, 'priorityError')
  }

  async function updateContact(c: Contact, fields: ContactEdit): Promise<boolean> {
    setListError(null)
    const changes: Partial<Contact> = { ...fields }
    // Scheduling a new follow-up date on a finished contact makes it pending again.
    if (c.followed_up && fields.follow_up_date && fields.follow_up_date !== c.follow_up_date?.slice(0, 10)) {
      changes.followed_up = false
    }
    const { error } = await supabase.from('contacts').update(changes).eq('id', c.id)
    if (error) {
      setListError({ key: 'updateError', detail: error.message })
      return false
    }
    patchLocal(c.id, changes)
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
  const topTags = tagCounts.slice(0, SUGGESTED_TAG_COUNT).map(([tag]) => tag)
  const dueCount = contacts.filter(isDue).length

  // Ignore selected tags that no longer exist (e.g. after an edit or delete).
  const activeTags = selectedTags.filter((tag) => tagCounts.some(([x]) => x === tag))

  const toggleTag = (tag: string) =>
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]))

  const visible = sortContacts(
    contacts.filter(
      (c) =>
        (!priorityOnly || c.is_priority) &&
        (!dueOnly || isDue(c)) &&
        activeTags.every((tag) => (c.tags ?? []).includes(tag)),
    ),
  )

  let emptyKey: MsgKey = 'empty'
  if (dueOnly || activeTags.length > 0) emptyKey = 'emptyFiltered'
  else if (priorityOnly) emptyKey = 'emptyPriority'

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
        <TagInput
          tags={tags}
          onChange={setTags}
          draft={tagDraft}
          onDraftChange={setTagDraft}
          suggestions={topTags}
        />
        <FollowUpPicker value={followUpDate} onChange={setFollowUpDate} />

        <button
          type="button"
          className="link more-toggle"
          onClick={() => setShowMore((v) => !v)}
          aria-expanded={showMore}
        >
          {showMore ? `▴ ${t('less')}` : `▾ ${t('more')}`}
        </button>
        {showMore && (
          <div className="more">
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
          </div>
        )}

        {saveError && <p className="error">{t(saveError.key)}: {saveError.detail}</p>}
        <button type="submit" disabled={saving || !name.trim() || !metDate}>
          {saving ? t('saving') : t('save')}
        </button>
      </form>

      <div className="toolbar">
        <button
          className={`pill filter due-filter${dueOnly ? ' on' : ''}`}
          onClick={() => setDueOnly((v) => !v)}
          aria-pressed={dueOnly}
        >
          ⏰ {t('dueFilter')} <span className="count">{dueCount}</span>
        </button>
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
        !listError && <p className="muted empty">{t(emptyKey)}</p>
      ) : (
        <ul className="list">
          {visible.map((c) => (
            <ContactCard
              key={c.id}
              contact={c}
              needsFollowUp={needsFollowUp(c)}
              tagSuggestions={topTags}
              onToggleFollowUp={() => toggleFollowedUp(c)}
              onTogglePriority={() => togglePriority(c)}
              onUpdate={(fields) => updateContact(c, fields)}
              onDelete={() => deleteContact(c)}
            />
          ))}
        </ul>
      )}
    </>
  )
}
