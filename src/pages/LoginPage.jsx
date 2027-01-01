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

export function LoginPage() {
  const { signIn, signUp, sendPasswordReset, isConfigured, authError } = useAuth()
  const [mode, setMode] = useState('login') // login | signup | forgot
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
      setErrorMessage('Masukkan alamat email Anda.')
      return
    }

    if (mode === 'login' && !password) {
      setErrorMessage('Masukkan password Anda.')
      return
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setErrorMessage('Masukkan nama lengkap Anda.')
        return
      }
      if (password.length < 8) {
        setErrorMessage('Password minimal 8 karakter.')
        return
      }
    }

    setSubmitting(true)
    try {
      if (mode === 'login') {
        const { error } = await signIn(email, password)
        if (error) {
          setErrorMessage(error.message)
        }
      } else if (mode === 'signup') {
        const { data, error } = await signUp(email, password, fullName)
        if (error) {
          setErrorMessage(error.message)
        } else if (!data?.session) {
          setSuccessMessage(
            'Akun berhasil dibuat! Cek inbox/spam email Anda untuk verifikasi sebelum login.',
          )
        }
      } else {
        const { error } = await sendPasswordReset(email)
        if (error) {
          setErrorMessage(error.message)
        } else {
          setSuccessMessage(
            'Tautan reset password telah dikirim. Periksa kotak masuk email Anda.',
          )
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  const activeError = errorMessage || (!isConfigured ? authError : '')

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#FAF8F5] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[#EAE3D9] bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF8F5] border border-[#EAE3D9] text-[#7A5C46]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#3B2F2F] leading-tight">Study Hub</h1>
            <p className="text-xs text-[#8C7A6B]">Personal Academic Workspace</p>
          </div>
        </div>

        <div className="mb-6">
          <h2 className="text-lg font-semibold text-[#3B2F2F]">
            {mode === 'login'
              ? 'Masuk ke Workspace'
              : mode === 'signup'
                ? 'Daftar Akun Baru'
                : 'Reset Password'}
          </h2>
          <p className="mt-1 text-sm text-[#8C7A6B]">
            {mode === 'login'
              ? 'Masuk untuk mengakses data akademik pribadi Anda.'
              : mode === 'signup'
                ? 'Setiap akun memiliki ruang data privat yang terpisah otomatis dengan RLS.'
                : 'Masukkan email akun untuk menerima tautan pemulihan password.'}
          </p>
        </div>

        {(mode === 'login' || mode === 'signup') && (
          <div className="mb-5 grid grid-cols-2 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#7A5C46] shadow-xs' : 'text-[#8C7A6B]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                mode === 'signup' ? 'bg-white text-[#7A5C46] shadow-xs' : 'text-[#8C7A6B]'
              }`}
            >
              Daftar Akun
            </button>
          </div>
        )}

        {activeError && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#F5E1DA] px-3.5 py-3 text-sm text-[#8A422D]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{activeError}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#E3EDE4] px-3.5 py-3 text-sm text-[#2F5E38]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="full-name" className="block text-sm font-medium text-[#3B2F2F] mb-1.5">
                Nama Lengkap
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7A6B]" />
                <input
                  id="full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama kamu"
                  className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 py-2.5 pl-10 pr-3.5 text-sm text-[#3B2F2F] placeholder:text-[#8C7A6B]/70 focus:border-[#7A5C46] focus:bg-white focus:outline-none transition"
                  disabled={submitting || !isConfigured}
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[#3B2F2F] mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7A6B]" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 py-2.5 pl-10 pr-3.5 text-sm text-[#3B2F2F] placeholder:text-[#8C7A6B]/70 focus:border-[#7A5C46] focus:bg-white focus:outline-none transition"
                disabled={submitting || !isConfigured}
                required
              />
            </div>
          </div>

          {(mode === 'login' || mode === 'signup') && (
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#3B2F2F] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7A6B]" />
                <input
                  id="password"
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Minimal 8 karakter' : '••••••••'}
                  className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 py-2.5 pl-10 pr-3.5 text-sm text-[#3B2F2F] placeholder:text-[#8C7A6B]/70 focus:border-[#7A5C46] focus:bg-white focus:outline-none transition"
                  disabled={submitting || !isConfigured}
                  required
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login'
              ? 'Masuk'
              : mode === 'signup'
                ? 'Daftar Sekarang'
                : 'Kirim Tautan Reset'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-[#8C7A6B]">
          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className="font-medium text-[#7A5C46] hover:underline cursor-pointer"
            >
              Lupa password?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1 font-medium text-[#7A5C46] hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke login
            </button>
          )}
          <span>Data privat per akun</span>
        </div>
      </div>
    </main>
  )
}

export default LoginPage
