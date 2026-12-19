import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import { Chat } from './pages/Chat'
import { Library } from './pages/Library'

function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9'
  return (
    <span
      className={`inline-flex ${box} items-center justify-center rounded-md bg-accent text-surface`}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="h-[55%] w-[55%]" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M7 4.5h7L18 8.5v11a1 1 0 01-1 1H7a1 1 0 01-1-1v-14a1 1 0 011-1z" />
        <path d="M14 4.5V8.5H18M9 13h6M9 16.5h4" stroke="currentColor" />
      </svg>
    </span>
  )
}

function Header() {
  return (
    <header className="border-b border-rule-soft bg-surface/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link to="/" className="group flex items-center gap-2.5">
          <BrandMark size="sm" />
          <span className="font-display text-[1.2rem] font-semibold tracking-tight text-ink">
            DocuMind
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `rounded-md px-3 py-1.5 transition-colors ${
                isActive ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:bg-rule-soft/70 hover:text-ink'
              }`
            }
          >
            Library
          </NavLink>
          <NavLink
            to="/chat"
            className={({ isActive }) =>
              `rounded-md px-3 py-1.5 transition-colors ${
                isActive ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:bg-rule-soft/70 hover:text-ink'
              }`
            }
          >
            Chat
          </NavLink>
        </nav>
      </div>
    </header>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell flex h-full flex-col">
        <Header />
        <main className="min-h-0 flex-1">
          <Routes>
            <Route path="/" element={<Library />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/chat/:documentId" element={<Chat />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
