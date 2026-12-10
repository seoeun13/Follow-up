import { useState, type FormEvent } from 'react'
import { supabase } from './supabase'

export default function Auth() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function run(mode: 'signin' | 'signup') {
    setBusy(true)
    setError(null)
    setInfo(null)
    const { data, error } =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (error) return setError(error.message)
    if (mode === 'signup' && !data.session) {
      setInfo('확인 메일을 보냈습니다. 메일 인증 후 로그인해 주세요.')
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
        placeholder="이메일"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <input
        type="password"
        placeholder="비밀번호 (6자 이상)"
        autoComplete="current-password"
        minLength={6}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      {error && <p className="error">{error}</p>}
      {info && <p className="muted">{info}</p>}
      <div className="row">
        <button type="submit" disabled={busy}>
          로그인
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={(e) => {
            if (e.currentTarget.form?.reportValidity()) run('signup')
          }}
        >
          회원가입
        </button>
      </div>
    </form>
  )
}
