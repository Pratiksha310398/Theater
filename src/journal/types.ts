export type MoodValue = 1 | 2 | 3 | 4 | 5

export const MOODS: { value: MoodValue; label: string; emoji: string }[] = [
  { value: 1, label: 'Awful', emoji: '😞' },
  { value: 2, label: 'Low', emoji: '😕' },
  { value: 3, label: 'Okay', emoji: '😐' },
  { value: 4, label: 'Good', emoji: '🙂' },
  { value: 5, label: 'Great', emoji: '😄' },
]

export function moodOf(value: number | null | undefined) {
  return MOODS.find((m) => m.value === value)
}

/** A saved journal entry. Everything but id, text and createdAt is optional,
 *  so entries saved by the first version of the app still load. */
export type Entry = {
  id: string
  title?: string
  text: string
  mood?: MoodValue
  tags?: string[]
  createdAt: string
  updatedAt?: string
}

/** The editable fields of an entry, while it is being written. */
export type Draft = {
  title: string
  text: string
  mood: MoodValue | null
  tags: string[]
}

export const emptyDraft: Draft = { title: '', text: '', mood: null, tags: [] }
