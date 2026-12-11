import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  Info,
  Loader2,
  Lock,
  Mail,
  Moon,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import dishSalad from '../assets/dish-salad.jpg'
import { GoogleAuthButton } from '../components/auth/GoogleAuthButton'
import { BrandLogo } from '../components/ui/BrandLogo'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'

interface LocationState {
  from?: { pathname?: string }
}

export function AuthPage() {
  const { login, register } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()

  const mode: 'login' | 'register' =
    location.pathname === '/register' ? 'register' : 'login'
  const isDark = theme === 'dark'
  const redirectTo =
    (location.state as LocationState | null)?.from?.pathname || '/dashboard'

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [acceptedNotice, setAcceptedNotice] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [infoNotice, setInfoNotice] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function switchMode(next: 'login' | 'register') {
    if (next === mode) return
    setError(null)
    setInfoNotice(null)
    setSuccessMsg(null)
    navigate(next === 'register' ? '/register' : '/login', {
      replace: true,
      state: location.state,
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setInfoNotice(null)
    setSuccessMsg(null)

    const cleanEmail = email.trim()
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.')
      return
    }

    if (mode === 'login') {
      if (!password) {
        setError('Please enter your password.')
        return
      }
      setIsSubmitting(true)
      try {
        await login({ email: cleanEmail, password })
        navigate(redirectTo, { replace: true })
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to sign in. Please check your credentials.',
        )
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    // Registration validation
    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }
    if (
      password.length < 8 ||
      !/[A-Za-z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setError(
        'Password must be at least 8 characters and include a letter and a number.',
      )
      return
    }
    if (confirmPassword !== password) {
      setError('Passwords do not match.')
      return
    }
    if (!acceptedNotice) {
      setError('Please acknowledge the nutrition & screening notice.')
      return
    }

    setIsSubmitting(true)
    try {
      await register({ name: name.trim(), email: cleanEmail, password })
      setSuccessMsg('Account created! Opening your dashboard...')
      setTimeout(() => {
        navigate('/dashboard', { replace: true })
      }, 350)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create account. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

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
            : 'pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-emerald-300/45 blur-3xl'
        }
      />
      <div
        aria-hidden="true"
        className={
          isDark
            ? 'pointer-events-none absolute -right-24 -bottom-24 h-[28rem] w-[28rem] rounded-full bg-emerald-400/12 blur-3xl'
            : 'pointer-events-none absolute -right-24 -bottom-24 h-[28rem] w-[28rem] rounded-full bg-emerald-300/40 blur-3xl'
        }
      />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 pt-5 sm:px-10">
        <Link
          to="/"
          className="inline-flex items-center transition-transform duration-200 hover:scale-[1.02]"
        >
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

      {/* Main Split Content */}
      <main className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-5 py-8 sm:px-10 lg:grid-cols-12">
        {/* Left Hero Showcase */}
        <section className="hidden flex-col justify-center space-y-6 lg:col-span-6 lg:flex">
          <div>
            <h1 className="text-4xl leading-tight font-extrabold tracking-tight xl:text-5xl">
              Smart Nutrition
              <span className="mt-1 block">
                For{' '}
                <span className="relative inline-block text-[#16a34a]">
                  Healthier
                  <svg
                    viewBox="0 0 180 14"
                    fill="none"
                    aria-hidden="true"
                    className="absolute -bottom-2 left-0 w-full"
                  >
                    <path
                      d="M3 10C48 3 128 2 177 8"
                      stroke="#22c55e"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>{' '}
                Choices
              </span>
            </h1>
            <p
              className={
                isDark
                  ? 'mt-5 max-w-md text-sm leading-relaxed text-slate-300'
                  : 'mt-5 max-w-md text-sm leading-relaxed text-ink-muted'
              }
            >
              Track your nutrition, scan food labels &amp; barcodes, and get
              personalized allergy-safe recommendations.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <span
              className={
                isDark
                  ? 'inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-slate-100 backdrop-blur-md'
                  : 'inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3.5 py-2 text-xs font-medium text-[#0f2942] shadow-xs backdrop-blur-md'
              }
            >
              <ScanLine className="h-4 w-4 text-[#16a34a]" />
              <span>Scan &amp; Analyze</span>
            </span>
            <span
              className={
                isDark
                  ? 'inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-slate-100 backdrop-blur-md'
                  : 'inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3.5 py-2 text-xs font-medium text-[#0f2942] shadow-xs backdrop-blur-md'
              }
            >
              <HeartPulse className="h-4 w-4 text-[#16a34a]" />
              <span>Track Your Health</span>
            </span>
            <span
              className={
                isDark
                  ? 'inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-slate-100 backdrop-blur-md'
                  : 'inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3.5 py-2 text-xs font-medium text-[#0f2942] shadow-xs backdrop-blur-md'
              }
            >
              <Sparkles className="h-4 w-4 text-[#16a34a]" />
              <span>Personalized Picks</span>
            </span>
          </div>

          {/* Floating Bowl Pedestal with Glass Insight Badges */}
          <div className="relative mt-4 flex items-center pt-2">
            <div className="float-slow relative h-64 w-64 overflow-hidden rounded-full border-4 border-white/80 bg-white/60 p-2 shadow-[0_24px_50px_-12px_rgba(16,185,129,0.3)] backdrop-blur-md">
              <img
                src={dishSalad}
                alt="Fresh balanced nutrition bowl"
                className="h-full w-full rounded-full object-cover"
              />
            </div>

            <div className="float-delayed -ml-10 flex flex-col gap-3">
              <div
                className={
                  isDark
                    ? 'flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs shadow-lg backdrop-blur-md'
                    : 'flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/75 px-4 py-2.5 text-xs text-[#0f2942] shadow-lg backdrop-blur-md'
                }
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 text-[#16a34a]">
                  <BarChart3 className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold">Nutrition Insights</p>
                  <p className="text-[11px] opacity-75">
                    Macros, Sugar &amp; Sodium
                  </p>
                </div>
              </div>

              <div
                className={
                  isDark
                    ? 'ml-4 flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs shadow-lg backdrop-blur-md'
                    : 'ml-4 flex items-center gap-2.5 rounded-2xl border border-white/80 bg-white/75 px-4 py-2.5 text-xs text-[#0f2942] shadow-lg backdrop-blur-md'
                }
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 text-[#16a34a]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold">Allergy Guardrails</p>
                  <p className="text-[11px] opacity-75">
                    Deterministic Safety
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Frosted-Glass Auth Card */}
        <section className="flex justify-center lg:col-span-6 lg:justify-end">
          <div
            className={
              isDark
                ? 'flex min-h-[630px] w-full max-w-md flex-col rounded-3xl border border-white/15 bg-[#0c1d30]/80 p-6 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:min-h-[650px] sm:p-8'
                : 'flex min-h-[630px] w-full max-w-md flex-col rounded-3xl border border-white/85 bg-white/75 p-6 shadow-[0_24px_60px_-15px_rgba(15,41,66,0.16)] backdrop-blur-xl sm:min-h-[650px] sm:p-8'
            }
          >
            {/* Sliding Glossy Sign In / Sign Up Pill Switcher */}
            <div
              className={
                isDark
                  ? 'relative mx-auto mb-6 grid w-full max-w-[260px] grid-cols-2 rounded-full border border-white/15 bg-white/5 p-1'
                  : 'relative mx-auto mb-6 grid w-full max-w-[260px] grid-cols-2 rounded-full border border-white bg-white/80 p-1 shadow-xs'
              }
            >
              <span
                aria-hidden="true"
                className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-linear-to-r from-[#22c55e] to-[#0f7648] shadow-md transition-transform duration-300 ease-out ${
                  mode === 'register' ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`relative z-10 rounded-full py-2 text-xs font-semibold transition-colors duration-200 ${
                  mode === 'login'
                    ? 'text-white'
                    : isDark
                      ? 'text-slate-300 hover:text-white'
                      : 'text-[#0f2942] hover:text-[#16a34a]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`relative z-10 rounded-full py-2 text-xs font-semibold transition-colors duration-200 ${
                  mode === 'register'
                    ? 'text-white'
                    : isDark
                      ? 'text-slate-300 hover:text-white'
                      : 'text-[#0f2942] hover:text-[#16a34a]'
                }`}
              >
                Sign Up
              </button>
            </div>

            {/* Animated Form Container */}
            <div
              key={mode}
              className="auth-form-enter flex flex-1 flex-col justify-center"
            >
              <div className="mb-5 text-center">
                <h2 className="text-2xl font-bold tracking-tight">
                  {mode === 'login' ? 'Welcome Back!' : 'Create Your Account'}
                </h2>
                <p
                  className={
                    isDark
                      ? 'mt-1 text-xs text-slate-300'
                      : 'mt-1 text-xs text-ink-muted'
                  }
                >
                  {mode === 'login'
                    ? 'Sign in to continue your health journey'
                    : 'Join NutriLens AI to personalize your nutrition'}
                </p>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-300/60 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              {infoNotice ? (
                <div
                  role="status"
                  className="mb-4 flex items-start gap-2 rounded-2xl border border-sky-300/60 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-600 dark:text-sky-300"
                >
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{infoNotice}</span>
                </div>
              ) : null}

              {successMsg ? (
                <div
                  role="status"
                  className="mb-4 flex items-start gap-2 rounded-2xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-600 dark:text-emerald-300"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              ) : null}

              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                {mode === 'register' ? (
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                      className={
                        isDark
                          ? 'w-full rounded-full border border-white/15 bg-white/10 py-3 pr-4 pl-11 text-sm text-white placeholder:text-slate-400 focus:border-[#22c55e] focus:outline-none'
                          : 'w-full rounded-full border border-white bg-white/85 py-3 pr-4 pl-11 text-sm text-[#0f2942] shadow-xs placeholder:text-slate-400 focus:border-[#22c55e] focus:outline-none'
                      }
                    />
                  </div>
                ) : null}

                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className={
                      isDark
                        ? 'w-full rounded-full border border-white/15 bg-white/10 py-3 pr-4 pl-11 text-sm text-white placeholder:text-slate-400 focus:border-[#22c55e] focus:outline-none'
                        : 'w-full rounded-full border border-white bg-white/85 py-3 pr-4 pl-11 text-sm text-[#0f2942] shadow-xs placeholder:text-slate-400 focus:border-[#22c55e] focus:outline-none'
                    }
                  />
                </div>

                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      mode === 'login' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'login'
                        ? 'Password'
                        : 'Password (8+ chars, letter & number)'
                    }
                    className={
                      isDark
                        ? 'w-full rounded-full border border-white/15 bg-white/10 py-3 pr-11 pl-11 text-sm text-white placeholder:text-slate-400 focus:border-[#22c55e] focus:outline-none'
                        : 'w-full rounded-full border border-white bg-white/85 py-3 pr-11 pl-11 text-sm text-[#0f2942] shadow-xs placeholder:text-slate-400 focus:border-[#22c55e] focus:outline-none'
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute top-1/2 right-4 -translate-y-1/2 text-ink-muted hover:text-[#16a34a]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {mode === 'register' ? (
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className={
                        isDark
                          ? 'w-full rounded-full border border-white/15 bg-white/10 py-3 pr-4 pl-11 text-sm text-white placeholder:text-slate-400 focus:border-[#22c55e] focus:outline-none'
                          : 'w-full rounded-full border border-white bg-white/85 py-3 pr-4 pl-11 text-sm text-[#0f2942] shadow-xs placeholder:text-slate-400 focus:border-[#22c55e] focus:outline-none'
                      }
                    />
                  </div>
                ) : null}

                {mode === 'login' ? (
                  <div className="flex items-center justify-between px-1 text-xs">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-[#16a34a]"
                      />
                      <span className="opacity-80">Remember me</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setInfoNotice(
                          'Password reset emails are not configured in local dev. Create a new account via Sign Up if needed.',
                        )
                      }
                      className="font-medium text-[#16a34a] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-start gap-2 px-1 text-[11px] leading-relaxed opacity-85">
                    <input
                      type="checkbox"
                      checked={acceptedNotice}
                      onChange={(e) => setAcceptedNotice(e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#16a34a]"
                    />
                    <span>
                      I understand NutriLens AI provides nutrition &amp;
                      screening guidance, not medical diagnosis.
                    </span>
                  </label>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-glossy inline-flex w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-[#22c55e] to-[#0f7648] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_12px_28px_-8px_rgba(16,185,129,0.65)] hover:shadow-[0_16px_34px_-8px_rgba(16,185,129,0.8)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {mode === 'login'
                          ? 'Signing in...'
                          : 'Creating account...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {mode === 'login' ? 'Sign In' : 'Create Account'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              {/* Divider + Continue with Google */}
              <div className="my-5 flex items-center gap-3 text-xs opacity-65">
                <div className="h-px flex-1 bg-current opacity-25" />
                <span>or</span>
                <div className="h-px flex-1 bg-current opacity-25" />
              </div>

              <GoogleAuthButton
                label={
                  mode === 'login'
                    ? 'Continue with Google'
                    : 'Sign up with Google'
                }
              />

              <p className="mt-5 text-center text-xs opacity-85">
                {mode === 'login' ? (
                  <>
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-semibold text-[#16a34a] hover:underline"
                    >
                      Create account &rarr;
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#16a34a] hover:underline"
                    >
                      Sign in &rarr;
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-5 pb-5 text-xs opacity-75 sm:px-10">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[#16a34a]" />
          <span>Your data, your health — always secure.</span>
        </span>
        <span>NutriLens AI | Smart Nutrition System</span>
      </footer>
    </div>
  )
}
