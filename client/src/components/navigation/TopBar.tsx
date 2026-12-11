import {
  Bell,
  ChevronDown,
  ChevronRight,
  Home,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  UserRound,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useTheme } from '../../hooks/useTheme'
import { PRIMARY_NAV_ITEMS } from './navItems'

interface TopBarProps {
  onOpenMenu: () => void
}

export function TopBar({ onOpenMenu }: TopBarProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [notifOpen, setNotifOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)

  const activeItem =
    PRIMARY_NAV_ITEMS.find((item) => pathname.startsWith(item.to)) ??
    PRIMARY_NAV_ITEMS[0]

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault()
        setSearchOpen(true)
      } else if (e.key === 'Escape') {
        setSearchOpen(false)
        setNotifOpen(false)
        setAccountOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const filteredNav = PRIMARY_NAV_ITEMS.filter(
    (item) =>
      !searchQuery.trim() ||
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const firstName = user?.name?.split(' ')[0] ?? 'Account'

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-[var(--color-editorial-surface)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1220px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-subtle text-heading hover:bg-sage-bg lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 items-center gap-2 text-xs"
            >
              <Link
                to="/dashboard"
                className="text-muted transition-colors hover:text-heading"
                aria-label="Dashboard Home"
              >
                <Home className="h-3.5 w-3.5" />
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-muted" />
              <span className="truncate font-semibold text-heading">
                {activeItem.label}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-line bg-subtle px-3 py-1.5 text-xs text-muted transition-all duration-200 hover:border-green/30 hover:text-heading sm:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search anything...</span>
              <kbd className="rounded border border-line bg-[var(--color-editorial-surface)] px-1.5 py-0.5 font-mono text-[10px] text-muted">
                /
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-subtle text-heading transition-colors hover:bg-sage-bg"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-sand-accent" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-green" aria-hidden="true" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v)
                  setAccountOpen(false)
                }}
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-subtle text-heading transition-colors hover:bg-sage-bg"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-green" />
              </button>
              {notifOpen ? (
                <div className="panel absolute right-0 mt-2 w-72 p-3 text-xs shadow-xl">
                  <p className="font-semibold text-heading">Workspace Alerts</p>
                  <div className="mt-2 space-y-2">
                    <Link
                      to="/reports"
                      onClick={() => setNotifOpen(false)}
                      className="block rounded-lg border border-line bg-subtle p-2 hover:bg-sage-bg/50"
                    >
                      <p className="font-medium text-heading">Lab Report Trends</p>
                      <p className="text-[11px] text-muted">
                        Compare historical biomarkers &amp; download summaries.
                      </p>
                    </Link>
                    <Link
                      to="/meal-planner"
                      onClick={() => setNotifOpen(false)}
                      className="block rounded-lg border border-line bg-subtle p-2 hover:bg-sage-bg/50"
                    >
                      <p className="font-medium text-heading">Allergy-Safe Meal Plan</p>
                      <p className="text-[11px] text-muted">
                        Generate your daily Indian meal plan &amp; grocery list.
                      </p>
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen((v) => !v)
                    setNotifOpen(false)
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-subtle px-2.5 py-1.5 text-xs font-medium text-heading transition-colors hover:bg-sage-bg"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green text-[11px] font-semibold text-white">
                    {firstName.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[100px] truncate sm:inline">
                    {firstName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted" />
                </button>

                {accountOpen ? (
                  <div className="panel absolute right-0 mt-2 w-52 p-2 text-xs shadow-xl">
                    <div className="border-b border-line px-2.5 py-2">
                      <p className="font-semibold text-heading">{user.name}</p>
                      <p className="truncate text-[11px] text-muted">My workspace</p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        to="/profile"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-heading hover:bg-subtle"
                      >
                        <UserRound className="h-3.5 w-3.5 text-muted" />
                        <span>Health Profile</span>
                      </Link>
                      <Link
                        to="/settings"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-heading hover:bg-subtle"
                      >
                        <Settings className="h-3.5 w-3.5 text-muted" />
                        <span>Settings</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false)
                          logout()
                          navigate('/login', { replace: true })
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-danger-ink hover:bg-danger-bg"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {searchOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4 pt-20 backdrop-blur-xs"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="panel w-full max-w-lg p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-line pb-3">
              <Search className="h-4 w-4 text-muted" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to any page or tool..."
                className="flex-1 bg-transparent text-sm text-heading focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-lg p-1 text-muted hover:bg-subtle"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
              {filteredNav.map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.to}>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false)
                        setSearchQuery('')
                        navigate(item.to)
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-sage-bg/60"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-green" />
                      <div>
                        <p className="text-xs font-semibold text-heading">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-muted">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  )
}
