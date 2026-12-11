import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && anonKey)

export const supabase = createClient(url ?? 'http://localhost', anonKey ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true },
})

export type Contact = {
  id: string
  user_id: string
  name: string
  met_at: string | null
  note: string | null
  linkedin_url: string | null
  met_date: string
  followed_up: boolean
  is_priority: boolean
  tags: string[]
  follow_up_date: string | null
  last_followed_up_at: string | null
  created_at: string
}
