import { Loader2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import LoginPage from '../pages/LoginPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'

export function ProtectedRoute({ children }) {
  const { user, loading, isPasswordRecovery } = useAuth()

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#FAF8F5] px-4">
        <div className="flex flex-col items-center gap-3 text-[#8C7A6B]">
          <Loader2 className="h-7 w-7 animate-spin text-[#7A5C46]" />
          <p className="text-sm font-medium">Memeriksa sesi Study Hub...</p>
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
