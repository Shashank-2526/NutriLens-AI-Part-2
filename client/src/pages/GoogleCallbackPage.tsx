import { AlertCircle, Loader2, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BrandLogo } from '../components/ui/BrandLogo'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'

export function GoogleCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { completeGoogleLogin } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const errParam = searchParams.get('error')
    if (errParam) {
      setError(errParam)
      return
    }
    const token = searchParams.get('token')
    const id = searchParams.get('id')
    const name = searchParams.get('name')
    const email = searchParams.get('email')

    if (!token || !id || !email) {
      setError('Incomplete Google authentication response.')
      return
    }

    completeGoogleLogin(
      { id, name: name || email.split('@')[0], email },
      token,
    )
    navigate('/dashboard', { replace: true })
  }, [searchParams, completeGoogleLogin, navigate])

  return (
    <div
      className={
        isDark
          ? 'page-enter relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-linear-to-br from-[#071422] via-[#0c2235] to-[#08241d] text-slate-100'
          : 'page-enter relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-linear-to-br from-[#e9f8ef] via-[#f6fcfa] to-[#dff5e8] text-[#0f2942]'
      }
    >
      {/* Ambient Glossy Glows */}
      <div
        aria-hidden="true"
        className={
          isDark
            ? 'pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl'
            : 'pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-emerald-300/35 blur-3xl'
        }
      />
      <div
        aria-hidden="true"
        className={
          isDark
            ? 'pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl'
            : 'pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-sky-300/30 blur-3xl'
        }
      />

      {/* Top Header */}
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 pt-5 sm:px-10">
        <Link to="/" className="transition-transform hover:scale-[1.02]">
          <BrandLogo
            desktopClassName="h-16 w-auto object-contain sm:h-20"
            mobileClassName="h-14 w-auto object-contain"
          />
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="btn-glossy inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#0f2942] shadow-xs backdrop-blur-md hover:bg-white"
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-emerald-700" />
              <span>Dark</span>
            </>
          )}
        </button>
      </header>

      {/* Centered Card */}
      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 items-center px-5 py-8">
        <div
          className={
            isDark
              ? 'w-full rounded-3xl border border-white/15 bg-[#0c1d30]/80 p-7 shadow-2xl backdrop-blur-xl'
              : 'w-full rounded-3xl border border-white/80 bg-white/80 p-7 shadow-2xl backdrop-blur-xl'
          }
        >
          <h1 className="text-xl font-bold">Signing in with Google</h1>
          <p className="mt-1 text-xs opacity-75">
            Completing your NutriLens AI authentication
          </p>

          <div className="mt-6">
            {error ? (
              <div className="space-y-4">
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
                <Link
                  to="/login"
                  className="btn-glossy inline-flex w-full items-center justify-center rounded-xl bg-brand-green px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-brand-green-dark"
                >
                  Back to Sign In
                </Link>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-brand-green" />
                <p className="mt-3 text-sm opacity-80">
                  Verifying your Google account...
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="relative z-10 pb-5 text-center text-[11px] opacity-65">
        Educational &amp; screening support only. NutriLens AI does not replace
        clinical diagnosis or medical advice.
      </footer>
    </div>
  )
}
