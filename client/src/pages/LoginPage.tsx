import { AlertCircle, Eye, EyeOff, Loader2, Sparkles } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../components/auth/AuthLayout'
import { GoogleAuthButton } from '../components/auth/GoogleAuthButton'
import { useAuth } from '../hooks/useAuth'

interface LocationState {
  from?: { pathname?: string }
}

export function LoginPage() {
  const { login, isMockMode } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo =
    (location.state as LocationState | null)?.from?.pathname || '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submitCredentials(nextEmail: string, nextPassword: string) {
    setError(null)

    if (!nextEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setError('Please enter a valid email address.')
      return
    }
    if (!nextPassword) {
      setError('Please enter your password.')
      return
    }

    setIsSubmitting(true)
    try {
      await login({ email: nextEmail, password: nextPassword })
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
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submitCredentials(email, password)
  }

  function handleDemoLogin() {
    const demoEmail = 'demo@nutrilens.ai'
    const demoPassword = 'Password123'
    setEmail(demoEmail)
    setPassword(demoPassword)
    void submitCredentials(demoEmail, demoPassword)
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access your health profile, scans, and recommendations."
    >
      {isMockMode ? (
        <div className="mb-5 rounded-xl border border-blue-200 bg-sky-soft px-3.5 py-2.5 text-xs text-navy-800">
          <p className="font-medium">Preview Mock Authentication Active</p>
          <p className="mt-0.5 text-ink-muted">
            Backend API connects in Milestone 11. Use the demo account below or
            create a new local preview account.
          </p>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-navy-900"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 block w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-slate-400 focus:border-sky-accent focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-navy-900"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="block w-full rounded-xl border border-border bg-white py-2.5 pr-10 pl-3.5 text-sm text-ink placeholder:text-slate-400 focus:border-sky-accent focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-2.5 flex items-center text-ink-muted hover:text-navy-900"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-glossy inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-navy-800 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign In</span>
          )}
        </button>

        {isMockMode ? (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleDemoLogin}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-brand-green-soft px-4 py-2.5 text-sm font-medium text-brand-green-dark transition-colors hover:bg-emerald-100 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Sign In with Demo Preview Account</span>
          </button>
        ) : null}
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-ink-muted">
        <span className="h-px flex-1 bg-border" />
        <span>or</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <GoogleAuthButton label="Continue with Google" />

      <p className="mt-6 text-center text-sm text-ink-muted">
        Don&apos;t have an account?{' '}
        <Link
          to="/register"
          className="font-medium text-sky-accent hover:underline"
        >
          Create account
        </Link>
      </p>
    </AuthLayout>
  )
}
