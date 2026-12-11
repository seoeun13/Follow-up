import type { ChangeEvent, KeyboardEvent } from 'react'
import { useI18n } from './i18n'
import { MAX_TAGS, normalizeTags } from './tags'

type Props = {
  tags: string[]
  onChange: (tags: string[]) => void
  /** Unconfirmed text. Kept by the parent so it can be included on save. */
  draft: string
  onDraftChange: (draft: string) => void
  /** Most-used tags, shown as one-tap chips under the input. */
  suggestions?: string[]
}

const SEPARATOR = /[,\s]+/

export default function TagInput({ tags, onChange, draft, onDraftChange: setDraft, suggestions = [] }: Props) {
  const { t } = useI18n()
  const full = tags.length >= MAX_TAGS

  function commit(parts: string[]) {
    const next = normalizeTags([...tags, ...parts])
    if (next.length !== tags.length) onChange(next)
  }

  function onInput(e: ChangeEvent<HTMLInputElement>) {
    const value = e.target.value
    // Handles typed or pasted separators; keep the last unfinished part as the draft.
    if (SEPARATOR.test(value) && !(e.nativeEvent as InputEvent).isComposing) {
      const parts = value.split(SEPARATOR)
      const rest = parts.pop() ?? ''
      commit(parts)
      setDraft(rest)
    } else {
      setDraft(value)
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') {
      e.preventDefault()
      commit([draft])
      setDraft('')
    } else if (e.key === 'Backspace' && draft === '' && tags.length > 0) {
      onChange(tags.slice(0, -1))
    }
  }

  return (
    <div className="field">
      <span>{t('tags')}</span>
      <div className="tag-input">
        {tags.map((tag) => (
          <span key={tag} className="chip">
            #{tag}
            <button
              type="button"
              className="chip-x"
              onClick={() => onChange(tags.filter((x) => x !== tag))}
              aria-label={`${t('removeTag')}: ${tag}`}
            >
              ×
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={onInput}
          onKeyDown={onKeyDown}
          placeholder={full ? t('tagsMax') : t('tagsPlaceholder')}
          disabled={full}
          aria-label={t('tags')}
        />
      </div>
      {suggestions.length > 0 && (
        <div className="chips suggest" role="group" aria-label={t('frequentTags')}>
          <span className="suggest-label">{t('frequentTags')}</span>
          {suggestions.map((tag) => {
            const added = tags.includes(tag)
            return (
              <button
                key={tag}
                type="button"
                className={`chip suggest-chip${added ? ' added' : ''}`}
                disabled={added || full}
                onClick={() => commit([tag])}
                aria-label={`${t('addTag')}: ${tag}`}
              >
                {added ? '✓' : '+'} #{tag}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
