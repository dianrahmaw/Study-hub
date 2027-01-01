import { Loader2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
import LoginPage from '../pages/LoginPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'

export function ProtectedRoute({ children }) {
  const { user, loading, isPasswordRecovery } = useAuth()
  const { t } = useLanguage()

  if (loading) {
    return (
      <main className="min-h-[100dvh] flex items-center justify-center bg-canvas px-4">
        <div className="flex items-center gap-2.5 text-ink-muted">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
          <p className="text-sm font-medium">{t.auth.checkingSession}</p>
        </div>
      </main>
    )
  }

  if (isPasswordRecovery) {
    return <ResetPasswordPage />
  }

  if (!user) {
    return <LoginPage />
  }

  return children
}

export default ProtectedRoute
