import type { ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useTheme } from '../hooks/useTheme'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

const icons = {
  plus: <path d="M12 5v14M5 12h14" />,
  journal: <path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M10 8h5M10 12h5" />,
  tasks: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
}

const sections = [
  { to: '/journal', label: 'Journal', icon: icons.journal },
  { to: '/todo', label: 'Tasks', icon: icons.tasks },
]

export default function Layout() {
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  const nextTheme = theme === 'dark' ? 'light' : 'dark'

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            D
          </span>
          <span className="label">Daybook</span>
        </div>

        <button
          type="button"
          className="new-button"
          aria-label="New entry"
          title="New entry"
          // The Journal page watches this state to open a blank entry.
          onClick={() => navigate('/journal', { state: { compose: Date.now() } })}
        >
          <Icon>{icons.plus}</Icon>
          <span>New entry</span>
        </button>

        <nav className="nav" aria-label="Sections">
          {sections.map((s) => (
            <NavLink
              key={s.to}
              to={s.to}
              aria-label={s.label}
              title={s.label}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              <Icon>{s.icon}</Icon>
              <span>{s.label}</span>
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          className="nav-link theme-toggle"
          onClick={toggle}
          aria-label={`Switch to ${nextTheme} theme`}
          title={`Switch to ${nextTheme} theme`}
        >
          <Icon>{theme === 'dark' ? icons.sun : icons.moon}</Icon>
          <span className="label">{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
        </button>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
