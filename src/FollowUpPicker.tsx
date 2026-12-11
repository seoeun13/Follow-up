import { useState } from 'react'
import { useI18n, type MsgKey } from './i18n'
import { addDaysLocal, formatShortDate } from './dates'

const PRESETS: { days: number; key: MsgKey }[] = [
  { days: 1, key: 'followTomorrow' },
  { days: 3, key: 'follow3Days' },
  { days: 7, key: 'follow1Week' },
]

type Props = {
  /** YYYY-MM-DD, or '' for none */
  value: string
  onChange: (value: string) => void
}

export default function FollowUpPicker({ value, onChange }: Props) {
  const { t, lang } = useI18n()
  const presetMatch = PRESETS.find((p) => addDaysLocal(p.days) === value)
  // Show the date input when the user chose "custom", or when an existing
  // value doesn't match a preset (e.g. editing a card saved days ago).
  const [customOpen, setCustomOpen] = useState(() => !!value && !presetMatch)
  const customActive = customOpen || (!!value && !presetMatch)

  function pickPreset(days: number) {
    const date = addDaysLocal(days)
    setCustomOpen(false)
    onChange(value === date ? '' : date) // tap the active chip again to clear
  }

  return (
    <div className="field">
      <span>
        {t('followUpDate')} <em className="optional">· {t('followUpOptional')}</em>
      </span>
      <div className="chips" role="group" aria-label={t('followUpDate')}>
        {PRESETS.map((p) => {
          const on = !customActive && presetMatch?.days === p.days
          return (
            <button
              key={p.days}
              type="button"
              className={`chip filter-chip${on ? ' on' : ''}`}
              aria-pressed={on}
              onClick={() => pickPreset(p.days)}
            >
              {t(p.key)}
            </button>
          )
        })}
        <button
          type="button"
          className={`chip filter-chip${customActive ? ' on' : ''}`}
          aria-pressed={customActive}
          onClick={() => setCustomOpen(true)}
        >
          {t('followCustom')}
        </button>
      </div>
      {customActive && (
        <input
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={t('followUpDate')}
        />
      )}
      {value && (
        <div className="picked-date">
          <span>📅 {formatShortDate(value, lang)}</span>
          <button
            type="button"
            className="link"
            onClick={() => {
              onChange('')
              setCustomOpen(false)
            }}
          >
            {t('clearDate')}
          </button>
        </div>
      )}
    </div>
  )
}
