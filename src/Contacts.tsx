import { useEffect, useState, type FormEvent } from 'react'
import { supabase, type Contact } from './supabase'
import { useI18n, type MsgKey } from './i18n'

const OVERDUE_DAYS = 3

function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function daysSince(dateStr: string): number {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number)
  const met = new Date(y, m - 1, d)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((today.getTime() - met.getTime()) / 86_400_000)
}

const isOverdue = (c: Contact) => !c.followed_up && daysSince(c.met_date) > OVERDUE_DAYS

function sortContacts(list: Contact[]): Contact[] {
  return [...list].sort((a, b) => {
    const o = Number(isOverdue(b)) - Number(isOverdue(a))
    if (o !== 0) return o
    if (a.met_date !== b.met_date) return a.met_date < b.met_date ? 1 : -1
    return a.created_at < b.created_at ? 1 : -1
  })
}

type Err = { key: MsgKey; detail: string }

export default function Contacts() {
  const { t } = useI18n()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<Err | null>(null)

  const [name, setName] = useState('')
  const [metAt, setMetAt] = useState('')
  const [note, setNote] = useState('')
  const [linkedin, setLinkedin] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<Err | null>(null)

  useEffect(() => {
    supabase
      .from('contacts')
      .select('*')
      .order('met_date', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        setLoading(false)
        if (error) setLoadError({ key: 'loadError', detail: error.message })
        else setContacts(data as Contact[])
      })
  }, [])

  async function onSave(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    setSaveError(null)
    const { data, error } = await supabase
      .from('contacts')
      .insert({
        name: name.trim(),
        met_at: metAt.trim() || null,
        note: note.trim() || null,
        linkedin_url: linkedin.trim() || null,
        met_date: todayLocal(),
        followed_up: false,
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
  }

  async function toggle(c: Contact) {
    const next = !c.followed_up
    setContacts((prev) => prev.map((x) => (x.id === c.id ? { ...x, followed_up: next } : x)))
    const { error } = await supabase.from('contacts').update({ followed_up: next }).eq('id', c.id)
    if (error) {
      setContacts((prev) => prev.map((x) => (x.id === c.id ? { ...x, followed_up: !next } : x)))
      setLoadError({ key: 'toggleError', detail: error.message })
    }
  }

  const sorted = sortContacts(contacts)

  return (
    <>
      <form className="card form" onSubmit={onSave}>
        <input placeholder={t('name')} value={name} onChange={(e) => setName(e.target.value)} required />
        <input placeholder={t('metAt')} value={metAt} onChange={(e) => setMetAt(e.target.value)} />
        <input placeholder={t('note')} value={note} onChange={(e) => setNote(e.target.value)} />
        <input
          type="url"
          placeholder={t('linkedin')}
          value={linkedin}
          onChange={(e) => setLinkedin(e.target.value)}
        />
        {saveError && <p className="error">{t(saveError.key)}: {saveError.detail}</p>}
        <button type="submit" disabled={saving || !name.trim()}>
          {saving ? t('saving') : t('save')}
        </button>
      </form>

      {loadError && <p className="error">{t(loadError.key)}: {loadError.detail}</p>}
      {loading ? (
        <p className="muted">{t('loading')}</p>
      ) : sorted.length === 0 && !loadError ? (
        <p className="muted empty">{t('empty')}</p>
      ) : (
        <ul className="list">
          {sorted.map((c) => {
            const overdue = isOverdue(c)
            return (
              <li key={c.id} className={`card contact${overdue ? ' overdue' : ''}${c.followed_up ? ' done' : ''}`}>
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
                  {c.linkedin_url && (
                    <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="small">
                      LinkedIn
                    </a>
                  )}
                </div>
                <button
                  className={`check${c.followed_up ? ' on' : ''}`}
                  onClick={() => toggle(c)}
                  aria-pressed={c.followed_up}
                  aria-label={c.followed_up ? t('unmarkDone') : t('markDone')}
                  title={c.followed_up ? t('done') : t('notDone')}
                >
                  ✓
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
