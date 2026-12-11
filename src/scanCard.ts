import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { imageFileToJpegBase64 } from './image'
import type { MsgKey } from './i18n'

export type CardFields = { name: string; company: string; title: string; email: string; phone: string }

const ERROR_KEYS: Record<string, MsgKey> = {
  unauthorized: 'scanErrUnauthorized',
  payload_too_large: 'scanErrTooLarge',
  invalid_image: 'scanErrImage',
  not_business_card: 'scanErrNotCard',
}

export class ScanError extends Error {
  constructor(public key: MsgKey) {
    super(key)
  }
}

export async function scanBusinessCard(file: File): Promise<CardFields> {
  let image: string
  try {
    image = await imageFileToJpegBase64(file)
  } catch {
    throw new ScanError('scanErrImage')
  }

  const { data, error } = await supabase.functions.invoke('scan-card', { body: { image } })
  if (error) {
    let code = ''
    if (error instanceof FunctionsHttpError) {
      try {
        code = (await error.context.json()).error ?? ''
      } catch {
        // non-JSON error body
      }
    }
    throw new ScanError(ERROR_KEYS[code] ?? 'scanErrFailed')
  }
  const d = (data ?? {}) as Partial<CardFields>
  const s = (v: unknown) => (typeof v === 'string' ? v : '')
  return { name: s(d.name), company: s(d.company), title: s(d.title), email: s(d.email), phone: s(d.phone) }
}

/** "Company · Title · email · phone", skipping empty parts. */
export function cardToNote(c: CardFields): string {
  return [c.company, c.title, c.email, c.phone].map((x) => x.trim()).filter(Boolean).join(' · ')
}
