import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, isConfigured } from './supabase'
import { useI18n } from './i18n'
import Auth from './Auth'
import Contacts from './Contacts'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const { lang, setLang, t } = useI18n()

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
        <div className="header-actions">
          <button
            className="pill"
            onClick={() => setLang(lang === 'ko' ? 'en' : 'ko')}
            aria-label={t('switchLangLabel')}
          >
            {t('switchLang')}
          </button>
          {session && (
            <button className="link" onClick={() => supabase.auth.signOut()}>
              {t('logout')}
            </button>
          )}
        </div>
      </header>
      {!isConfigured ? (
        <p className="error">{t('configError')}</p>
      ) : !ready ? (
        <p className="muted">{t('loading')}</p>
      ) : session ? (
        <Contacts />
      ) : (
        <Auth />
      )}
    </main>
  )
}
