import { useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
import { LanguageSwitch } from '../components/LanguageSwitch'

const inputCls =
  'w-full rounded-lg border border-line bg-surface py-2.5 pl-10 pr-3.5 text-base sm:text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none transition disabled:opacity-60'

export function LoginPage() {
  const { signIn, signUp, sendPasswordReset, isConfigured, authError } = useAuth()
  const { t } = useLanguage()
  const [mode, setMode] = useState('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  function switchMode(nextMode) {
    setMode(nextMode)
    setErrorMessage('')
    setSuccessMessage('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')

    if (!email.trim()) {
      setErrorMessage(t.auth.emailRequired)
      return
    }

    if (mode === 'login' && !password) {
      setErrorMessage(t.auth.passwordRequired)
      return
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setErrorMessage(t.auth.nameRequired)
        return
      }
      if (password.length < 8) {
        setErrorMessage(t.auth.passwordMin)
        return
      }
    }

    setSubmitting(true)
    try {
      if (mode === 'login') {
        const { error } = await signIn(email, password)
        if (error) setErrorMessage(error.message)
      } else if (mode === 'signup') {
        const { data, error } = await signUp(email, password, fullName)
        if (error) {
          setErrorMessage(error.message)
        } else if (!data?.session) {
          setSuccessMessage(t.auth.signupSuccess)
        }
      } else {
        const { error } = await sendPasswordReset(email)
        if (error) {
          setErrorMessage(error.message)
        } else {
          setSuccessMessage(t.auth.forgotSuccess)
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  const activeError = errorMessage || (!isConfigured ? authError : '')

  return (
    <main className="min-h-[100dvh] flex items-center justify-center bg-canvas px-4 py-10 pt-safe pb-safe">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 sm:p-7">
        <div className="flex items-start justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-ink">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-ink leading-tight">Study Hub</h1>
              <p className="text-xs text-ink-muted">{t.auth.tagline}</p>
            </div>
          </div>
          <LanguageSwitch compact />
        </div>

        <div className="mb-5">
          <h2 className="text-base font-semibold text-ink">
            {mode === 'login'
              ? t.auth.loginTitle
              : mode === 'signup'
                ? t.auth.signupTitle
                : t.auth.forgotTitle}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            {mode === 'login'
              ? t.auth.loginSub
              : mode === 'signup'
                ? t.auth.signupSub
                : t.auth.forgotSub}
          </p>
        </div>

        {(mode === 'login' || mode === 'signup') && (
          <div className="mb-5 grid grid-cols-2 rounded-lg bg-surface-subtle p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-md py-1.5 text-sm font-medium transition cursor-pointer ${
                mode === 'login' ? 'bg-surface text-ink font-semibold' : 'text-ink-muted'
              }`}
            >
              {t.auth.tabLogin}
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`rounded-md py-1.5 text-sm font-medium transition cursor-pointer ${
                mode === 'signup' ? 'bg-surface text-ink font-semibold' : 'text-ink-muted'
              }`}
            >
              {t.auth.tabSignup}
            </button>
          </div>
        )}

        {activeError && (
          <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-bad-line bg-bad-bg px-3.5 py-2.5 text-sm text-bad-ink">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{activeError}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-ok-line bg-ok-bg px-3.5 py-2.5 text-sm text-ok-ink">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="full-name" className="block text-sm font-medium text-ink mb-1">
                {t.auth.fullName}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  id="full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.auth.namePlaceholder}
                  className={inputCls}
                  disabled={submitting || !isConfigured}
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-ink mb-1">
              {t.auth.email}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className={inputCls}
                disabled={submitting || !isConfigured}
                required
              />
            </div>
          </div>

          {(mode === 'login' || mode === 'signup') && (
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-ink mb-1">
                {t.auth.password}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  id="password"
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'signup'
                      ? t.auth.passwordSignupPlaceholder
                      : t.auth.passwordLoginPlaceholder
                  }
                  className={inputCls}
                  disabled={submitting || !isConfigured}
                  required
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login'
              ? t.auth.submitLogin
              : mode === 'signup'
                ? t.auth.submitSignup
                : t.auth.submitForgot}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-ink-muted">
          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className="font-medium text-accent hover:underline cursor-pointer"
            >
              {t.auth.forgotLink}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.auth.backToLogin}
            </button>
          )}
        </div>
      </div>
    </main>
  )
}

export default LoginPage
