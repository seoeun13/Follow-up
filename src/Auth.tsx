import { useState, type FormEvent } from 'react'
import { supabase } from './supabase'
import { useI18n } from './i18n'

export default function Auth() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<'checkEmail' | null>(null)

  async function run(mode: 'signin' | 'signup') {
    setBusy(true)
    setError(null)
    setInfo(null)
    const { data, error } =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (error) return setError(`${t('authError')}: ${error.message}`)
    if (mode === 'signup' && !data.session) {
      setInfo('checkEmail')
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    run('signin')
  }

  return (
    <form className="card form" onSubmit={onSubmit}>
      <input
        type="email"
        placeholder={t('email')}
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <input
        type="password"
        placeholder={t('password')}
        autoComplete="current-password"
        minLength={6}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      {error && <p className="error">{error}</p>}
      {info && <p className="muted">{t(info)}</p>}
      <div className="row">
        <button type="submit" disabled={busy}>
          {t('signIn')}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={(e) => {
            if (e.currentTarget.form?.reportValidity()) run('signup')
          }}
        >
          {t('signUp')}
        </button>
      </div>
    </form>
  )
}
