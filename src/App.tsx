import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, configError } from './supabase'
import Auth from './Auth'
import Contacts from './Contacts'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <main className="container">
      <header className="header">
        <h1>FollowUp</h1>
        {session && (
          <button className="link" onClick={() => supabase.auth.signOut()}>
            로그아웃
          </button>
        )}
      </header>
      {configError ? (
        <p className="error">{configError}</p>
      ) : !ready ? (
        <p className="muted">불러오는 중…</p>
      ) : session ? (
        <Contacts />
      ) : (
        <Auth />
      )}
    </main>
  )
}
