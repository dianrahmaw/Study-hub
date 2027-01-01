import { useState } from 'react'
import { AlertCircle, BookOpen, CheckCircle2, Loader2, Lock } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'

const inputCls =
  'w-full rounded-lg border border-line bg-surface py-2.5 pl-10 pr-3.5 text-base sm:text-sm text-ink focus:border-accent focus:outline-none transition disabled:opacity-60'

export function ResetPasswordPage() {
  const { updatePassword } = useAuth()
  const { t } = useLanguage()
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')

    if (newPassword.length < 8) {
      setErrorMessage(t.auth.passwordMin)
      return
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage(t.auth.mismatch)
      return
    }

    setSubmitting(true)
    try {
      const { error } = await updatePassword(newPassword)
      if (error) {
        setErrorMessage(error.message)
      } else {
        setSuccessMessage(t.auth.recoverySuccess)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-[100dvh] flex items-center justify-center bg-canvas px-4 py-10 pt-safe pb-safe">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 sm:p-7">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-ink">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-ink">{t.auth.recoveryTitle}</h1>
            <p className="text-xs text-ink-muted">{t.auth.recoverySub}</p>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-bad-line bg-bad-bg px-3.5 py-2.5 text-sm text-bad-ink">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-ok-line bg-ok-bg px-3.5 py-2.5 text-sm text-ok-ink">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-ink mb-1">
              {t.auth.newPassword}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t.auth.passwordSignupPlaceholder}
                className={inputCls}
                disabled={submitting}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="confirm-password" className="block text-sm font-medium text-ink mb-1">
              {t.auth.confirmPassword}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t.auth.confirmPlaceholder}
                className={inputCls}
                disabled={submitting}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 transition cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t.auth.savePassword}
          </button>
        </form>
      </div>
    </main>
  )
}

export default ResetPasswordPage
