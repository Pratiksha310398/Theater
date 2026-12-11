import { useEffect, useMemo, useRef, useState, type CSSProperties, type Ref } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { dayKey, daysAgo } from '../lib/dates'

type Priority = 'low' | 'normal' | 'high'
type Status = 'all' | 'active' | 'completed'
type DueFilter = 'any' | 'today' | 'overdue'

/** Everything but id, text and done is optional, so tasks saved by the
 *  first version of the app still load. `due` is a local yyyy-mm-dd day. */
type Task = {
  id: string
  text: string
  done: boolean
  priority?: Priority
  due?: string
  completedAt?: string
}

type TaskDraft = { text: string; priority: Priority; due: string }

const emptyTask: TaskDraft = { text: '', priority: 'normal', due: '' }
const PRIORITIES: Priority[] = ['high', 'normal', 'low']
const PRIORITY_RANK: Record<Priority, number> = { high: 0, normal: 1, low: 2 }
const PRIORITY_NAME: Record<Priority, string> = { high: 'High', normal: 'Normal', low: 'Low' }
const NEXT_PRIORITY: Record<Priority, Priority> = { normal: 'high', high: 'low', low: 'normal' }
const UNDO_MS = 6000
const CELEBRATE_MS = 2400

function dueInfo(due: string) {
  const today = dayKey(daysAgo(0))
  const [y, m, d] = due.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  let label: string
  if (due === today) label = 'today'
  else if (due === dayKey(daysAgo(-1))) label = 'tomorrow'
  else if (due === dayKey(daysAgo(1))) label = 'yesterday'
  else
    label = new Intl.DateTimeFormat(undefined, {
      day: 'numeric',
      month: 'short',
      year: y === new Date().getFullYear() ? undefined : 'numeric',
    }).format(date)
  return { label, overdue: due < today, today: due === today }
}

export default function Todo() {
  const [tasks, setTasks] = useLocalStorage<Task[]>('daybook.todos', [])
  const [draft, setDraft] = useState<TaskDraft>(emptyTask)
  const [editing, setEditing] = useState<{ id: string; value: TaskDraft } | null>(null)
  const [status, setStatus] = useState<Status>('all')
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'any'>('any')
  const [dueFilter, setDueFilter] = useState<DueFilter>('any')
  const [query, setQuery] = useState('')
  const [removed, setRemoved] = useState<Task[] | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const addInput = useRef<HTMLInputElement>(null)

  const today = dayKey(daysAgo(0))
  const open = tasks.filter((t) => !t.done)
  const doneCount = tasks.length - open.length
  const highCount = open.filter((t) => t.priority === 'high').length
  const todayCount = open.filter((t) => t.due === today).length
  const overdueCount = open.filter((t) => t.due !== undefined && t.due < today).length
  const filtering = query.trim() !== '' || priorityFilter !== 'any' || dueFilter !== 'any'

  useEffect(() => {
    if (!removed) return
    const timer = setTimeout(() => setRemoved(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [removed])

  useEffect(() => {
    if (!celebrate) return
    const timer = setTimeout(() => setCelebrate(false), CELEBRATE_MS)
    return () => clearTimeout(timer)
  }, [celebrate])

  // "/" jumps to the add-task box from anywhere on the page.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const el = e.target as HTMLElement
      if (e.key !== '/' || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return
      e.preventDefault()
      addInput.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Active tasks: highest priority first, then earliest due date. Completed: most recent first.
  const { active, completed } = useMemo(() => {
    const q = query.trim().toLowerCase()
    const visible = tasks.filter(
      (t) =>
        (priorityFilter === 'any' || (t.priority ?? 'normal') === priorityFilter) &&
        (dueFilter === 'any' ||
          (dueFilter === 'today' && t.due === today) ||
          (dueFilter === 'overdue' && !t.done && t.due !== undefined && t.due < today)) &&
        (!q || t.text.toLowerCase().includes(q)),
    )
    const active = visible
      .filter((t) => !t.done)
      .sort(
        (a, b) =>
          PRIORITY_RANK[a.priority ?? 'normal'] - PRIORITY_RANK[b.priority ?? 'normal'] ||
          (a.due ?? '9999').localeCompare(b.due ?? '9999'),
      )
    const completed = visible
      .filter((t) => t.done)
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    return { active, completed }
  }, [tasks, query, priorityFilter, dueFilter, today])

  const shownActive = status === 'completed' ? [] : active
  const shownCompleted = status === 'active' ? [] : completed

  function addTask() {
    const text = draft.text.trim()
    if (!text) return
    setTasks([
      ...tasks,
      {
        id: crypto.randomUUID(),
        text,
        done: false,
        priority: draft.priority,
        due: draft.due || undefined,
      },
    ])
    // Keep priority and due date, so adding several similar tasks is quick.
    setDraft({ ...draft, text: '' })
  }

  function saveEdit() {
    if (!editing) return
    const text = editing.value.text.trim()
    if (!text) return
    setTasks(
      tasks.map((t) =>
        t.id === editing.id
          ? { ...t, text, priority: editing.value.priority, due: editing.value.due || undefined }
          : t,
      ),
    )
    setEditing(null)
  }

  function toggle(id: string) {
    const next = tasks.map((t) =>
      t.id === id
        ? { ...t, done: !t.done, completedAt: t.done ? undefined : new Date().toISOString() }
        : t,
    )
    setTasks(next)
    // Finishing the last open task earns a little confetti.
    if (open.length === 1 && open[0].id === id) setCelebrate(true)
  }

  function cyclePriority(id: string) {
    setTasks(
      tasks.map((t) => (t.id === id ? { ...t, priority: NEXT_PRIORITY[t.priority ?? 'normal'] } : t)),
    )
  }

  function remove(toRemove: Task[]) {
    const ids = new Set(toRemove.map((t) => t.id))
    setTasks(tasks.filter((t) => !ids.has(t.id)))
    setRemoved(toRemove)
  }

  function undoRemove() {
    if (!removed) return
    setTasks([...tasks, ...removed])
    setRemoved(null)
  }

  function clearFilters() {
    setQuery('')
    setPriorityFilter('any')
    setDueFilter('any')
  }

  function renderTask(task: Task) {
    if (editing?.id === task.id) {
      return (
        <li key={task.id}>
          <TaskForm
            value={editing.value}
            onChange={(value) => setEditing({ id: task.id, value })}
            onSubmit={saveEdit}
            submitLabel="Save"
            onCancel={() => setEditing(null)}
            autoFocus
          />
        </li>
      )
    }
    return (
      <TaskRow
        key={task.id}
        task={task}
        onToggle={() => toggle(task.id)}
        onCyclePriority={() => cyclePriority(task.id)}
        onEdit={() =>
          setEditing({
            id: task.id,
            value: { text: task.text, priority: task.priority ?? 'normal', due: task.due ?? '' },
          })
        }
        onDelete={() => remove([task])}
      />
    )
  }

  const segments: { value: Status; label: string; count: number }[] = [
    { value: 'all', label: 'All', count: tasks.length },
    { value: 'active', label: 'Active', count: open.length },
    { value: 'completed', label: 'Completed', count: doneCount },
  ]

  return (
    <section className="page">
      <p className="eyebrow">
        {tasks.length === 0
          ? 'No tasks yet'
          : open.length === 0
            ? 'Everything is done'
            : `${open.length} to do · ${doneCount} completed`}
      </p>
      <h1>Tasks</h1>

      <TaskForm
        value={draft}
        onChange={setDraft}
        onSubmit={addTask}
        submitLabel="Add task"
        inputRef={addInput}
        hint="Press / to jump here · Enter to add"
      />

      {tasks.length === 0 ? (
        <p className="empty">Nothing to do yet. Add your first task above.</p>
      ) : (
        <>
          <div className="todo-overview">
            <ProgressRing done={doneCount} total={tasks.length} />
            <StatButton
              label="High priority"
              value={highCount}
              selected={priorityFilter === 'high'}
              onClick={() => setPriorityFilter(priorityFilter === 'high' ? 'any' : 'high')}
            />
            <StatButton
              label="Due today"
              value={todayCount}
              selected={dueFilter === 'today'}
              onClick={() => setDueFilter(dueFilter === 'today' ? 'any' : 'today')}
            />
            <StatButton
              label="Overdue"
              value={overdueCount}
              alert={overdueCount > 0}
              selected={dueFilter === 'overdue'}
              onClick={() => setDueFilter(dueFilter === 'overdue' ? 'any' : 'overdue')}
            />
          </div>

          <div className="filters">
            <div className="segments" role="group" aria-label="Filter by status">
              {segments.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  className={status === s.value ? 'segment selected' : 'segment'}
                  aria-pressed={status === s.value}
                  onClick={() => setStatus(s.value)}
                >
                  {s.label} <span className="segment-count">{s.count}</span>
                </button>
              ))}
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks"
              aria-label="Search tasks"
            />
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as Priority | 'any')}
              aria-label="Filter by priority"
            >
              <option value="any">Any priority</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
          </div>

          {shownActive.length === 0 && shownCompleted.length === 0 && (
            <p className="empty">
              {filtering ? (
                <>
                  No tasks match.{' '}
                  <button type="button" className="link" onClick={clearFilters}>
                    Clear filters
                  </button>
                </>
              ) : status === 'active' ? (
                'All caught up. Nothing left to do.'
              ) : (
                'No completed tasks yet.'
              )}
            </p>
          )}

          {shownActive.length > 0 && (
            <div className="day-group">
              <div className="section-head">
                <h2>Active</h2>
              </div>
              <ul className="list">{shownActive.map(renderTask)}</ul>
            </div>
          )}

          {shownCompleted.length > 0 && (
            <div className="day-group">
              <div className="section-head">
                <h2>Completed</h2>
                <button type="button" className="ghost" onClick={() => remove(shownCompleted)}>
                  Clear {filtering ? 'these' : 'completed'}
                </button>
              </div>
              <ul className="list">{shownCompleted.map(renderTask)}</ul>
            </div>
          )}
        </>
      )}

      {celebrate && <Confetti />}

      {removed ? (
        <div className="toast" role="status">
          {removed.length === 1 ? 'Task deleted.' : `${removed.length} tasks deleted.`}
          <button type="button" className="link" onClick={undoRemove}>
            Undo
          </button>
        </div>
      ) : (
        celebrate && (
          <div className="toast" role="status">
            All done. Nice work!
          </div>
        )
      )}
    </section>
  )
}

function ProgressRing({ done, total }: { done: number; total: number }) {
  const radius = 22
  const circumference = 2 * Math.PI * radius
  const fraction = total === 0 ? 0 : done / total

  return (
    <div className="stat ring-card">
      <svg className="ring" viewBox="0 0 52 52" role="img" aria-label={`${done} of ${total} tasks completed`}>
        <circle className="ring-track" cx="26" cy="26" r={radius} />
        <circle
          className="ring-value"
          cx="26"
          cy="26"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
        />
        <text x="26" y="26" textAnchor="middle" dominantBaseline="central">
          {Math.round(fraction * 100)}%
        </text>
      </svg>
      <div>
        <div className="stat-label">Progress</div>
        <div className="stat-value">
          {done} of {total}
        </div>
      </div>
    </div>
  )
}

function StatButton({
  label,
  value,
  selected,
  alert,
  onClick,
}: {
  label: string
  value: number
  selected: boolean
  alert?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={selected ? 'stat stat-button selected' : 'stat stat-button'}
      aria-pressed={selected}
      title={selected ? 'Click to clear this filter' : `Show only: ${label.toLowerCase()}`}
      onClick={onClick}
    >
      <span className="stat-label">{label}</span>
      <span className={alert ? 'stat-value alert' : 'stat-value'}>{value}</span>
    </button>
  )
}

function TaskForm({
  value,
  onChange,
  onSubmit,
  submitLabel,
  onCancel,
  autoFocus,
  inputRef,
  hint,
}: {
  value: TaskDraft
  onChange: (next: TaskDraft) => void
  onSubmit: () => void
  submitLabel: string
  onCancel?: () => void
  autoFocus?: boolean
  inputRef?: Ref<HTMLInputElement>
  hint?: string
}) {
  const quickDates = [
    { label: 'Today', value: dayKey(daysAgo(0)) },
    { label: 'Tomorrow', value: dayKey(daysAgo(-1)) },
    { label: 'Next week', value: dayKey(daysAgo(-7)) },
  ]

  return (
    <form
      className="composer task-form"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && onCancel) onCancel()
      }}
    >
      <input
        ref={inputRef}
        className="task-input"
        value={value.text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder="What needs doing?"
        aria-label="Task"
        autoFocus={autoFocus}
      />

      <div className="composer-row">
        <span className="field-label">Priority</span>
        <div className="chips" role="group" aria-label="Priority">
          {PRIORITIES.map((p) => (
            <button
              key={p}
              type="button"
              className={value.priority === p ? 'chip selected' : 'chip'}
              data-priority={p}
              aria-pressed={value.priority === p}
              onClick={() => onChange({ ...value, priority: p })}
            >
              <span className="dot" aria-hidden="true" />
              {PRIORITY_NAME[p]}
            </button>
          ))}
        </div>
      </div>

      <div className="composer-row">
        <span className="field-label">Due</span>
        <div className="chips" role="group" aria-label="Due date">
          {quickDates.map((q) => (
            <button
              key={q.label}
              type="button"
              className={value.due === q.value ? 'chip selected' : 'chip'}
              aria-pressed={value.due === q.value}
              onClick={() => onChange({ ...value, due: value.due === q.value ? '' : q.value })}
            >
              {q.label}
            </button>
          ))}
          <input
            type="date"
            className="chip-date"
            value={value.due}
            onChange={(e) => onChange({ ...value, due: e.target.value })}
            aria-label="Pick a due date"
            title="Pick a due date"
          />
        </div>
      </div>

      <div className="composer-foot">
        <span className="composer-hint">{hint}</span>
        <span className="composer-actions">
          {onCancel && (
            <button type="button" className="ghost" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button type="submit" className="primary" disabled={!value.text.trim()}>
            {submitLabel}
          </button>
        </span>
      </div>
    </form>
  )
}

function TaskRow({
  task,
  onToggle,
  onCyclePriority,
  onEdit,
  onDelete,
}: {
  task: Task
  onToggle: () => void
  onCyclePriority: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const priority = task.priority ?? 'normal'
  const due = task.due ? dueInfo(task.due) : null
  const overdue = !task.done && due?.overdue

  return (
    <li className={task.done ? 'task done' : 'task'} data-priority={priority}>
      <input
        type="checkbox"
        checked={task.done}
        onChange={onToggle}
        aria-label={`${task.done ? 'Mark as not done' : 'Mark as done'}: ${task.text}`}
      />
      <div className="task-body">
        <span
          className="task-text"
          onDoubleClick={task.done ? undefined : onEdit}
          title={task.done ? undefined : 'Double-click to edit'}
        >
          {task.text}
        </span>
        {(due || priority !== 'normal') && (
          <div className="task-meta">
            {priority !== 'normal' && (
              <span className="priority" data-priority={priority}>
                {PRIORITY_NAME[priority]} priority
              </span>
            )}
            {due && (
              <span className={overdue ? 'due overdue' : due.today && !task.done ? 'due today' : 'due'}>
                {overdue ? `Overdue · ${due.label}` : `Due ${due.label}`}
              </span>
            )}
          </div>
        )}
      </div>
      <span className="entry-actions">
        {!task.done && (
          <>
            <button
              type="button"
              className="priority-dot"
              data-priority={priority}
              aria-label={`Priority: ${PRIORITY_NAME[priority]}. Change to ${PRIORITY_NAME[NEXT_PRIORITY[priority]]}`}
              title={`Priority: ${PRIORITY_NAME[priority]} (click to change)`}
              onClick={onCyclePriority}
            />
            <button type="button" className="ghost" onClick={onEdit}>
              Edit
            </button>
          </>
        )}
        <button type="button" className="ghost" onClick={onDelete}>
          Delete
        </button>
      </span>
    </li>
  )
}

const CONFETTI_COLORS = ['--mood-1', '--mood-2', '--mood-3', '--mood-4', '--mood-5', '--accent']

function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          style={
            {
              left: `${(i * 37) % 100}%`,
              background: `var(${CONFETTI_COLORS[i % CONFETTI_COLORS.length]})`,
              animationDelay: `${(i % 7) * 0.08}s`,
              '--spin': `${(i % 2 ? 1 : -1) * (360 + i * 40)}deg`,
              '--drift': `${((i * 53) % 120) - 60}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
