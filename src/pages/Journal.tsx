import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router'
import EntryEditor from '../components/EntryEditor'
import MoodOverview from '../components/MoodOverview'
import { useLocalStorage } from '../hooks/useLocalStorage'
import {
  MOODS,
  emptyDraft,
  moodOf,
  type Draft,
  type Entry,
  type MoodValue,
} from '../journal/types'
import { dayKey, daysAgo } from '../lib/dates'

const PROMPTS = [
  "What's on your mind today?",
  'What went well today?',
  'What are you grateful for right now?',
  "What's been weighing on you?",
  'What did you learn today?',
  'What would make tomorrow better?',
  'Describe a moment from today worth remembering.',
]

const UNDO_MS = 6000
/** Selection value for the unsaved new entry (real entries use their id). */
const NEW = 'new'

const todayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

function dayLabel(date: Date) {
  const key = dayKey(date)
  if (key === dayKey(daysAgo(0))) return 'Today'
  if (key === dayKey(daysAgo(1))) return 'Yesterday'
  return dayFormat.format(date)
}

/** Title and preview text for an entry in the list. */
function summarize(title: string | undefined, text: string, mood: MoodValue | null | undefined) {
  const trimmed = text.trim()
  if (title?.trim()) return { title: title.trim(), snippet: trimmed }
  const [firstLine, ...rest] = trimmed.split('\n')
  if (firstLine) return { title: firstLine, snippet: rest.join(' ').trim() }
  const m = moodOf(mood)
  return { title: m ? `${m.label} check-in` : 'Untitled', snippet: '' }
}

export default function Journal() {
  const [entries, setEntries] = useLocalStorage<Entry[]>('daybook.journal', [])
  // The unsaved new entry is persisted too, so a refresh never loses writing.
  const [draft, setDraft] = useLocalStorage<Draft>('daybook.journal.draft', emptyDraft)
  const [selected, setSelected] = useState<string>(NEW)
  // On narrow screens only one pane shows at a time.
  const [editorOpen, setEditorOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [moodFilter, setMoodFilter] = useState<MoodValue | null>(null)
  const [deleted, setDeleted] = useState<{ entry: Entry; index: number } | null>(null)

  const now = new Date()
  const current = entries.find((entry) => entry.id === selected)
  const hasDraft =
    draft.title !== '' || draft.text !== '' || draft.mood !== null || draft.tags.length > 0

  // The sidebar navigates here: "New entry" passes `compose` and opens a blank
  // entry; the plain Journal link returns to the list when one pane is showing.
  const location = useLocation()
  const compose = Boolean((location.state as { compose?: number } | null)?.compose)
  useEffect(() => {
    if (compose) setSelected(NEW)
    setEditorOpen(compose)
  }, [location.key, compose])

  useEffect(() => {
    if (!deleted) return
    const timer = setTimeout(() => setDeleted(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [deleted])

  function open(id: string) {
    setSelected(id)
    setEditorOpen(true)
  }

  function addEntry() {
    const entry: Entry = {
      id: crypto.randomUUID(),
      title: draft.title.trim() || undefined,
      text: draft.text.trim(),
      mood: draft.mood ?? undefined,
      tags: draft.tags,
      createdAt: new Date().toISOString(),
    }
    setEntries([entry, ...entries])
    setDraft(emptyDraft)
    setSelected(entry.id)
  }

  // Existing entries save on every change.
  function updateEntry(id: string, value: Draft) {
    setEntries(
      entries.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              title: value.title || undefined,
              text: value.text,
              mood: value.mood ?? undefined,
              tags: value.tags,
              updatedAt: new Date().toISOString(),
            }
          : entry,
      ),
    )
  }

  function deleteEntry(id: string) {
    const index = entries.findIndex((entry) => entry.id === id)
    if (index === -1) return
    setDeleted({ entry: entries[index], index })
    setEntries(entries.filter((entry) => entry.id !== id))
    setSelected(NEW)
    setEditorOpen(false)
  }

  function undoDelete() {
    if (!deleted) return
    const next = [...entries]
    next.splice(Math.min(deleted.index, next.length), 0, deleted.entry)
    setEntries(next)
    setSelected(deleted.entry.id)
    setDeleted(null)
  }

  // Filtered entries, grouped by calendar day (entries are stored newest first).
  const groups = useMemo(() => {
    const q = query.trim().replace(/^#/, '').toLowerCase()
    const result: { key: string; date: Date; entries: Entry[] }[] = []
    for (const entry of entries) {
      if (moodFilter !== null && entry.mood !== moodFilter) continue
      if (q) {
        const haystack = [entry.title ?? '', entry.text, ...(entry.tags ?? [])]
          .join('\n')
          .toLowerCase()
        if (!haystack.includes(q)) continue
      }
      const date = new Date(entry.createdAt)
      const key = dayKey(date)
      const last = result[result.length - 1]
      if (last && last.key === key) last.entries.push(entry)
      else result.push({ key, date, entries: [entry] })
    }
    return result
  }, [entries, query, moodFilter])

  const filtering = query.trim() !== '' || moodFilter !== null
  const shown = groups.reduce((n, g) => n + g.entries.length, 0)
  const draftSummary = summarize(draft.title, draft.text, draft.mood)

  return (
    <div className={editorOpen ? 'journal editor-open' : 'journal'}>
      <aside className="list-pane" aria-label="Entries">
        <header className="pane-head">
          <h1>Journal</h1>
          <p className="pane-sub">
            {filtering
              ? `${shown} of ${entries.length} entries`
              : `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`}
          </p>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search entries and tags"
            aria-label="Search entries"
          />
          <div className="mood-filter" role="group" aria-label="Filter by mood">
            {MOODS.map((m) => (
              <button
                key={m.value}
                type="button"
                className={moodFilter === m.value ? 'mood-chip selected' : 'mood-chip'}
                aria-pressed={moodFilter === m.value}
                aria-label={`Show only ${m.label} entries`}
                title={m.label}
                onClick={() => setMoodFilter(moodFilter === m.value ? null : m.value)}
              >
                {m.emoji}
              </button>
            ))}
          </div>
        </header>

        <div className="pane-scroll">
          {entries.length > 0 && <MoodOverview entries={entries} />}

          {hasDraft && (
            <button
              type="button"
              className={current ? 'entry-item draft' : 'entry-item draft selected'}
              onClick={() => open(NEW)}
            >
              <span className="entry-item-title">{draftSummary.title}</span>
              {draftSummary.snippet && (
                <span className="entry-item-snippet">{draftSummary.snippet}</span>
              )}
              <span className="entry-item-meta">
                <span className="badge">Draft</span> Not saved yet
              </span>
            </button>
          )}

          {entries.length === 0 && (
            <p className="empty">
              No entries yet. Write a few lines, or just pick a mood for a quick check-in.
            </p>
          )}

          {entries.length > 0 && groups.length === 0 && (
            <p className="empty">
              No entries match.{' '}
              <button
                type="button"
                className="link"
                onClick={() => {
                  setQuery('')
                  setMoodFilter(null)
                }}
              >
                Clear filters
              </button>
            </p>
          )}

          {groups.map((group) => (
            <div key={group.key} className="day-group">
              <h2>{dayLabel(group.date)}</h2>
              {group.entries.map((entry) => {
                const { title, snippet } = summarize(entry.title, entry.text, entry.mood)
                const mood = moodOf(entry.mood)
                const tags = entry.tags ?? []
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className={entry.id === current?.id ? 'entry-item selected' : 'entry-item'}
                    aria-current={entry.id === current?.id ? 'true' : undefined}
                    onClick={() => open(entry.id)}
                  >
                    <span className="entry-item-title">{title}</span>
                    {snippet && <span className="entry-item-snippet">{snippet}</span>}
                    <span className="entry-item-meta">
                      {mood && (
                        <span title={mood.label}>
                          <span aria-hidden="true">{mood.emoji}</span>
                          <span className="sr-only">{mood.label}</span>
                        </span>
                      )}
                      <time dateTime={entry.createdAt}>
                        {timeFormat.format(new Date(entry.createdAt))}
                      </time>
                      {tags.slice(0, 2).map((tag) => (
                        <span key={tag} className="tag">
                          #{tag}
                        </span>
                      ))}
                      {tags.length > 2 && <span>+{tags.length - 2}</span>}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </aside>

      <section className="editor-pane" aria-label="Entry editor">
        {current ? (
          <EntryEditor
            key={current.id}
            value={{
              title: current.title ?? '',
              text: current.text,
              mood: current.mood ?? null,
              tags: current.tags ?? [],
            }}
            onChange={(value) => updateEntry(current.id, value)}
            meta={`${dayFormat.format(new Date(current.createdAt))} at ${timeFormat.format(new Date(current.createdAt))}`}
            status={current.updatedAt ? 'All changes saved' : 'Saved'}
            onDelete={() => deleteEntry(current.id)}
            onBack={() => setEditorOpen(false)}
          />
        ) : (
          <EntryEditor
            key={NEW}
            value={draft}
            onChange={setDraft}
            meta={todayFormat.format(now)}
            status={hasDraft ? 'Draft saved' : 'New entry'}
            onSave={addEntry}
            onDiscard={hasDraft ? () => setDraft(emptyDraft) : undefined}
            onBack={() => setEditorOpen(false)}
            placeholder={PROMPTS[now.getDate() % PROMPTS.length]}
          />
        )}
      </section>

      {deleted && (
        <div className="toast" role="status">
          Entry deleted.
          <button type="button" className="link" onClick={undoDelete}>
            Undo
          </button>
        </div>
      )}
    </div>
  )
}
