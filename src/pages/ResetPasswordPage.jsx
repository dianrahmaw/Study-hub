import { useState } from 'react'
import { AlertCircle, BookOpen, CheckCircle2, Loader2, Lock } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export function ResetPasswordPage() {
  const { updatePassword } = useAuth()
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
      setErrorMessage('Password baru minimal 8 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Konfirmasi password tidak cocok.')
      return
    }

    setSubmitting(true)
    try {
      const { error } = await updatePassword(newPassword)
      if (error) {
        setErrorMessage(error.message)
      } else {
        setSuccessMessage('Password berhasil diperbarui. Mengarahkan ke workspace...')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#FAF8F5] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[#EAE3D9] bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF8F5] border border-[#EAE3D9] text-[#7A5C46]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#3B2F2F]">Perbarui Password</h1>
            <p className="text-xs text-[#8C7A6B]">Study Hub • Pemulihan Akun</p>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#F5E1DA] px-3.5 py-3 text-sm text-[#8A422D]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#E3EDE4] px-3.5 py-3 text-sm text-[#2F5E38]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-[#3B2F2F] mb-1.5">
              Password Baru
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7A6B]" />
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 py-2.5 pl-10 pr-3.5 text-sm text-[#3B2F2F] focus:border-[#7A5C46] focus:bg-white focus:outline-none transition"
                disabled={submitting}
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="block text-sm font-medium text-[#3B2F2F] mb-1.5"
            >
              Konfirmasi Password Baru
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7A6B]" />
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password baru"
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 py-2.5 pl-10 pr-3.5 text-sm text-[#3B2F2F] focus:border-[#7A5C46] focus:bg-white focus:outline-none transition"
                disabled={submitting}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 transition cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Simpan Password Baru
          </button>
        </form>
      </div>
    </main>
  )
}

export default ResetPasswordPage
