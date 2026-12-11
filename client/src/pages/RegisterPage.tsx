import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../components/auth/AuthLayout'
import { GoogleAuthButton } from '../components/auth/GoogleAuthButton'
import { useAuth } from '../hooks/useAuth'

interface FieldErrors {
  name?: string
  email?: string
  password?: string
  confirmPassword?: string
  acceptedNotice?: string
}

export function RegisterPage() {
  const { register, isMockMode } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedNotice, setAcceptedNotice] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function validate(): FieldErrors {
    const errors: FieldErrors = {}
    if (name.trim().length < 2) {
      errors.name = 'Full name must be at least 2 characters.'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.'
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      errors.password =
        'Password must be at least 8 characters and include a letter and a number.'
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.'
    }
    if (!acceptedNotice) {
      errors.acceptedNotice =
        'Please acknowledge the nutrition & screening notice.'
    }
    return errors
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setSuccessMessage(null)

    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      await register({ name, email, password })
      setSuccessMessage('Account created! Redirecting to your dashboard...')
      setTimeout(() => {
        navigate('/dashboard', { replace: true })
      }, 450)
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to create account. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up your personal NutriLens AI profile in under a minute."
    >
      {isMockMode ? (
        <div className="mb-5 rounded-xl border border-blue-200 bg-sky-soft px-3.5 py-2.5 text-xs text-navy-800">
          <p className="font-medium">Preview Mock Registration Active</p>
          <p className="mt-0.5 text-ink-muted">
            Your preview account is stored only for this browser session until
            backend registration connects in Milestone 11.
          </p>
        </div>
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-brand-green-soft px-3.5 py-2.5 text-sm text-brand-green-dark"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="register-name"
            className="block text-sm font-medium text-navy-900"
          >
            Full name
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Priya Nair"
            aria-invalid={Boolean(fieldErrors.name)}
            className="mt-1.5 block w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-slate-400 focus:border-sky-accent focus:outline-none"
          />
          {fieldErrors.name ? (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block text-sm font-medium text-navy-900"
          >
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-invalid={Boolean(fieldErrors.email)}
            className="mt-1.5 block w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-slate-400 focus:border-sky-accent focus:outline-none"
          />
          {fieldErrors.email ? (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block text-sm font-medium text-navy-900"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters, letter + number"
              aria-invalid={Boolean(fieldErrors.password)}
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
          {fieldErrors.password ? (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="block text-sm font-medium text-navy-900"
          >
            Confirm password
          </label>
          <input
            id="register-confirm-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            className="mt-1.5 block w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-slate-400 focus:border-sky-accent focus:outline-none"
          />
          {fieldErrors.confirmPassword ? (
            <p className="mt-1 text-xs text-rose-600">
              {fieldErrors.confirmPassword}
            </p>
          ) : null}
        </div>

        <div>
          <label className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-muted">
            <input
              type="checkbox"
              checked={acceptedNotice}
              onChange={(e) => setAcceptedNotice(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border text-brand-green focus:ring-sky-accent"
            />
            <span>
              I understand that NutriLens AI provides general nutrition and
              health-screening information and does not provide medical
              diagnoses or treatment.
            </span>
          </label>
          {fieldErrors.acceptedNotice ? (
            <p className="mt-1 text-xs text-rose-600">
              {fieldErrors.acceptedNotice}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-glossy inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-green px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-brand-green-dark hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Creating account...</span>
            </>
          ) : (
            <span>Create Account</span>
          )}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-ink-muted">
        <span className="h-px flex-1 bg-border" />
        <span>or</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <GoogleAuthButton label="Sign up with Google" />

      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-medium text-sky-accent hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
