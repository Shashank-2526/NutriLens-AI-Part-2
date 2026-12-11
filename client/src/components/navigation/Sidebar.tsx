import { LogOut, MessageCircleQuestion, X } from 'lucide-react'
import { useEffect } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { cn } from '../../utils/cn'
import { BrandLogo } from '../ui/BrandLogo'
import { PRIMARY_NAV_ITEMS, type NavSection } from './navItems'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

const SECTIONS: NavSection[] = ['WORKSPACE', 'TOOLS & TRACKING', 'PREFERENCES']

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    onNavigate?.()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-full flex-col border-r border-line bg-[var(--color-editorial-surface)] text-ink">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <Link
          to="/dashboard"
          onClick={onNavigate}
          title="NutriLens AI Dashboard"
          className="flex items-center gap-2 transition-transform duration-200 hover:scale-[1.02]"
        >
          <BrandLogo
            desktopClassName="h-10 w-auto object-contain"
            mobileClassName="h-10 w-auto object-contain"
          />
        </Link>
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 space-y-5 overflow-y-auto px-3.5 py-5"
      >
        {SECTIONS.map((section) => {
          const items = PRIMARY_NAV_ITEMS.filter((i) => i.section === section)
          return (
            <div key={section}>
              <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.115em] text-muted uppercase">
                {section}
              </p>
              <div className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'group flex items-center justify-between rounded-xl px-3 py-2 text-[13px] transition-all duration-200',
                          isActive
                            ? 'bg-sage-bg font-semibold text-sage-ink shadow-2xs'
                            : 'font-medium text-muted hover:bg-subtle hover:text-heading',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={cn(
                                'h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-105',
                                isActive ? 'text-sage-ink' : 'text-muted group-hover:text-heading',
                              )}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {isActive ? (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-green" />
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="border-t border-line p-4">
        <Link
          to="/chat"
          onClick={onNavigate}
          className="mb-3 flex items-center gap-2.5 rounded-xl border border-line bg-subtle px-3 py-2.5 text-xs transition-all duration-200 hover:border-green/30 hover:bg-sage-bg/50"
        >
          <MessageCircleQuestion className="h-4 w-4 shrink-0 text-green" />
          <div className="min-w-0">
            <p className="font-semibold text-heading">Need a hand?</p>
            <p className="truncate text-[11px] text-muted">
              Ask AI Nutrition Assistant
            </p>
          </div>
        </Link>

        {user ? (
          <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-heading">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-muted">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="rounded-lg border border-line bg-subtle p-1.5 text-muted transition-colors hover:bg-danger-bg hover:text-danger-ink"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <p className="text-center text-[10px] leading-relaxed text-muted">
          Understand Your Food. Own Your Health.
        </p>
      </div>
    </div>
  )
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[244px]">
        <SidebarContent />
      </aside>

      {isOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-[244px] max-w-[85vw] flex-col">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 z-20 rounded-lg border border-line bg-subtle p-1.5 text-heading hover:bg-sage-bg"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={onClose} />
          </div>
        </div>
      ) : null}
    </>
  )
}
