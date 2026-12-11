import { useMemo } from 'react'
import { moodOf, type Entry } from '../journal/types'
import { dayKey, daysAgo } from '../lib/dates'

const DAYS_SHOWN = 14

const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' })
const fullDayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/** Summary stats and a 14-day mood chart for the journal. */
export default function MoodOverview({ entries }: { entries: Entry[] }) {
  const { days, streak, weekMood } = useMemo(() => {
    // Per calendar day: how many entries, and the sum/count of logged moods.
    const byDay = new Map<string, { entries: number; moodSum: number; moods: number }>()
    for (const entry of entries) {
      const key = dayKey(new Date(entry.createdAt))
      const day = byDay.get(key) ?? { entries: 0, moodSum: 0, moods: 0 }
      day.entries++
      if (entry.mood) {
        day.moodSum += entry.mood
        day.moods++
      }
      byDay.set(key, day)
    }

    const days = Array.from({ length: DAYS_SHOWN }, (_, i) => {
      const date = daysAgo(DAYS_SHOWN - 1 - i)
      const day = byDay.get(dayKey(date))
      return { date, mood: day && day.moods > 0 ? day.moodSum / day.moods : null }
    })

    // Consecutive days with an entry, ending today (or yesterday if today is still empty).
    let offset = byDay.has(dayKey(daysAgo(0))) ? 0 : 1
    let streak = 0
    while (byDay.has(dayKey(daysAgo(offset)))) {
      streak++
      offset++
    }

    let sum = 0
    let count = 0
    for (let i = 0; i < 7; i++) {
      const day = byDay.get(dayKey(daysAgo(i)))
      if (day) {
        sum += day.moodSum
        count += day.moods
      }
    }

    return { days, streak, weekMood: count > 0 ? moodOf(Math.round(sum / count)) : undefined }
  }, [entries])

  return (
    <section className="overview" aria-label="Journal overview">
      <dl className="stats">
        <div>
          <dt>Entries</dt>
          <dd>{entries.length}</dd>
        </div>
        <div>
          <dt>Day streak</dt>
          <dd>{streak}</dd>
        </div>
        <div>
          <dt>7-day mood</dt>
          <dd>{weekMood ? `${weekMood.emoji} ${weekMood.label}` : '—'}</dd>
        </div>
      </dl>

      <div className="mood-chart">
        <div className="mood-chart-title">Mood, last {DAYS_SHOWN} days</div>
        <ol className="mood-bars">
          {days.map(({ date, mood }) => {
            const level = mood === null ? undefined : moodOf(Math.round(mood))
            const label = `${fullDayFormat.format(date)}: ${level ? level.label : 'no mood logged'}`
            return (
              <li key={date.getTime()} title={label}>
                <div className="mood-bar-track">
                  {mood !== null && level ? (
                    <div
                      className="mood-bar"
                      data-mood={level.value}
                      style={{ height: `${(mood / 5) * 100}%` }}
                    />
                  ) : (
                    <div className="mood-bar empty" />
                  )}
                </div>
                <span aria-hidden="true">{weekdayFormat.format(date)}</span>
                <span className="sr-only">{label}</span>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
