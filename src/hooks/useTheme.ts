import { useState } from 'react'

export type Theme = 'light' | 'dark'

/** The current theme, plus a toggle. index.html sets the initial value before
 *  first paint; a choice is only stored once the user toggles, so until then
 *  the app follows the system setting. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  )

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem('daybook.theme', next)
    } catch {
      // Storage unavailable: the choice lasts for this visit only.
    }
    setTheme(next)
  }

  return { theme, toggle }
}
