import { useRef, useState, type KeyboardEvent } from 'react'
import { MOODS, type Draft } from '../journal/types'

type Props = {
  value: Draft
  onChange: (next: Draft) => void
  /** Date line shown above the title. */
  meta: string
  /** Save state shown in the toolbar, e.g. "Draft saved". */
  status: string
  /** New entries are saved explicitly; existing ones save as you type. */
  onSave?: () => void
  onDiscard?: () => void
  onDelete?: () => void
  /** Returns to the entry list on narrow screens. */
  onBack: () => void
  placeholder?: string
}

/** The journal's editor pane: toolbar, title, mood, tags and text. */
export default function EntryEditor({
  value,
  onChange,
  meta,
  status,
  onSave,
  onDiscard,
  onDelete,
  onBack,
  placeholder,
}: Props) {
  const textRef = useRef<HTMLTextAreaElement>(null)
  // An entry needs some writing or at least a mood (a quick check-in).
  const canSave = value.text.trim() !== '' || value.mood !== null
  const words = value.text.trim() ? value.text.trim().split(/\s+/).length : 0

  return (
    <div className="editor">
      <div className="editor-bar">
        <button type="button" className="ghost back" onClick={onBack}>
          ← Entries
        </button>
        <span className="editor-status">
          {status} · {words} {words === 1 ? 'word' : 'words'}
        </span>
        <span className="editor-actions">
          {onDiscard && (
            <button type="button" className="ghost" onClick={onDiscard}>
              Discard
            </button>
          )}
          {onDelete && (
            <button type="button" className="ghost danger" onClick={onDelete}>
              Delete
            </button>
          )}
          {onSave && (
            <button
              type="button"
              className="primary"
              disabled={!canSave}
              title="Ctrl+Enter"
              onClick={onSave}
            >
              Save entry
            </button>
          )}
        </span>
      </div>

      <div className="editor-body">
        <p className="eyebrow">{meta}</p>
        {/* A textarea, so long titles wrap; line breaks themselves are not allowed. */}
        <div className="grow editor-title" data-value={value.title}>
          <textarea
            rows={1}
            value={value.title}
            onChange={(e) => onChange({ ...value, title: e.target.value.replace(/\s*\n\s*/g, ' ') })}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
              e.preventDefault()
              if (e.ctrlKey || e.metaKey) {
                if (onSave && canSave) onSave()
              } else {
                textRef.current?.focus()
              }
            }}
            placeholder="Title"
            aria-label="Entry title"
          />
        </div>

        <div className="editor-fields">
          <div className="field-row">
            <span className="field-label" id="mood-label">
              Mood
            </span>
            <div className="mood-picker" role="group" aria-labelledby="mood-label">
              {MOODS.map((m) => {
                const selected = value.mood === m.value
                return (
                  <button
                    key={m.value}
                    type="button"
                    className={selected ? 'mood-option selected' : 'mood-option'}
                    data-mood={m.value}
                    aria-pressed={selected}
                    onClick={() => onChange({ ...value, mood: selected ? null : m.value })}
                  >
                    <span className="mood-emoji" aria-hidden="true">
                      {m.emoji}
                    </span>
                    {m.label}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="field-row">
            <span className="field-label">Tags</span>
            <TagInput tags={value.tags} onChange={(tags) => onChange({ ...value, tags })} />
          </div>
        </div>

        <div className="grow editor-text" data-value={value.text}>
          <textarea
            ref={textRef}
            value={value.text}
            onChange={(e) => onChange({ ...value, text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && onSave && canSave) {
                e.preventDefault()
                onSave()
              }
            }}
            placeholder={placeholder ?? 'Start writing…'}
            aria-label="Entry text"
          />
        </div>
      </div>
    </div>
  )
}

function TagInput({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState('')

  function commit() {
    const tag = text.trim().replace(/^#+/, '').toLowerCase()
    setText('')
    if (tag && !tags.includes(tag)) onChange([...tags, tag])
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      commit()
    } else if (e.key === 'Backspace' && text === '' && tags.length > 0) {
      onChange(tags.slice(0, -1))
    }
  }

  return (
    <div className="tags-field">
      {tags.map((tag) => (
        <span key={tag} className="tag">
          #{tag}
          <button
            type="button"
            className="tag-remove"
            aria-label={`Remove tag ${tag}`}
            onClick={() => onChange(tags.filter((t) => t !== tag))}
          >
            ×
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={commit}
        placeholder={tags.length === 0 ? 'Add tags: work, family, health…' : 'Add tag'}
        aria-label="Add a tag"
      />
    </div>
  )
}
