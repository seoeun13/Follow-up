import { useEffect, useState, type FormEvent } from 'react'
import { supabase, type Contact } from './supabase'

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

export default function Contacts() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [metAt, setMetAt] = useState('')
  const [note, setNote] = useState('')
  const [linkedin, setLinkedin] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('contacts')
      .select('*')
      .order('met_date', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        setLoading(false)
        if (error) setLoadError(`목록을 불러오지 못했습니다: ${error.message}`)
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
    if (error) return setSaveError(`저장하지 못했습니다: ${error.message}`)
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
      setLoadError(`변경하지 못했습니다: ${error.message}`)
    }
  }

  const sorted = sortContacts(contacts)

  return (
    <>
      <form className="card form" onSubmit={onSave}>
        <input placeholder="이름 *" value={name} onChange={(e) => setName(e.target.value)} required />
        <input placeholder="만난 곳" value={metAt} onChange={(e) => setMetAt(e.target.value)} />
        <input placeholder="메모 한 줄" value={note} onChange={(e) => setNote(e.target.value)} />
        <input
          type="url"
          placeholder="LinkedIn URL (선택)"
          value={linkedin}
          onChange={(e) => setLinkedin(e.target.value)}
        />
        {saveError && <p className="error">{saveError}</p>}
        <button type="submit" disabled={saving || !name.trim()}>
          {saving ? '저장 중…' : '저장'}
        </button>
      </form>

      {loadError && <p className="error">{loadError}</p>}
      {loading ? (
        <p className="muted">불러오는 중…</p>
      ) : sorted.length === 0 && !loadError ? (
        <p className="muted">아직 기록한 사람이 없습니다.</p>
      ) : (
        <ul className="list">
          {sorted.map((c) => {
            const overdue = isOverdue(c)
            return (
              <li key={c.id} className={`card contact${overdue ? ' overdue' : ''}${c.followed_up ? ' done' : ''}`}>
                <div className="contact-body">
                  <div className="contact-top">
                    <strong>{c.name}</strong>
                    {overdue && <span className="badge">팔로업 필요</span>}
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
                  aria-label={c.followed_up ? '팔로업 완료 취소' : '팔로업 완료로 표시'}
                  title={c.followed_up ? '팔로업 완료' : '팔로업 안 함'}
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
