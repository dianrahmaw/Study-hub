import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Database,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { verifyDatabaseFoundation } from '../lib/database'

const DEVELOPMENT_PHASES = [
  {
    id: 1,
    title: 'Phase 1 — Project Foundation',
    status: 'active',
    description: 'Setup Tailwind v4, Supabase, SQL migration, RLS, Auth, dan verifikasi koneksi.',
  },
  {
    id: 2,
    title: 'Phase 2 — Core Application',
    status: 'pending',
    description: 'Dashboard, Sidebar, My Courses, Roadmap, Notes, Resources, Task Manager.',
  },
  {
    id: 3,
    title: 'Phase 3 — Productivity',
    status: 'pending',
    description: 'Academic Calendar, Study Tracker, Study History, My Progress, Analytics.',
  },
  {
    id: 4,
    title: 'Phase 4 — Synchronization',
    status: 'pending',
    description: 'Supabase Realtime, cross-device sync, conflict handling, connection recovery.',
  },
  {
    id: 5,
    title: 'Phase 5 — Finalization',
    status: 'pending',
    description: 'Responsive optimization, Backup/Restore JSON, polishing, testing, Vercel deploy.',
  },
]

export function PhaseOneHome() {
  const { user, signOut } = useAuth()
  const [status, setStatus] = useState({
    loading: true,
    ok: false,
    error: null,
    tables: [],
    summary: { courses: 0, topics: 0, tasks: 0, studySessions: 0 },
  })

  const runVerification = useCallback(async () => {
    setStatus((prev) => ({ ...prev, loading: true, error: null }))
    const result = await verifyDatabaseFoundation()
    setStatus({ loading: false, ...result })
  }, [])

  useEffect(() => {
    let cancelled = false
    verifyDatabaseFoundation()
      .then((result) => {
        if (!cancelled) setStatus({ loading: false, ...result })
      })
      .catch((err) => {
        if (cancelled) return
        setStatus((prev) => ({
          ...prev,
          loading: false,
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memverifikasi database.',
        }))
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#3B2F2F]">
      <header className="border-b border-[#EAE3D9] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] text-[#7A5C46]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-[#3B2F2F]">Study Hub</h1>
              <p className="truncate text-xs text-[#8C7A6B]">Phase 1 • Foundation Verification</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-[#8C7A6B] max-w-[200px] truncate">
              {user?.email}
            </span>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#3B2F2F] hover:border-[#D9C7B8] hover:bg-white transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3EDE4] px-2.5 py-1 text-xs font-medium text-[#2F5E38]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Terautentikasi
              </span>
              <h2 className="mt-2.5 text-xl font-bold text-[#3B2F2F]">
                Fondasi Phase 1 Siap Diverifikasi
              </h2>
              <p className="mt-1 text-sm text-[#8C7A6B]">
                Halaman ini memeriksa koneksi aktual ke 9 tabel Supabase dengan kebijakan RLS aktif.
                Fitur lengkap Phase 2–5 akan dibangun setelah fondasi terverifikasi.
              </p>
            </div>

            <button
              type="button"
              onClick={runVerification}
              disabled={status.loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-4 py-2 text-sm font-medium text-[#3B2F2F] hover:border-[#7A5C46] disabled:opacity-60 transition cursor-pointer shrink-0"
            >
              {status.loading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
              ) : (
                <RefreshCw className="h-4 w-4 text-[#7A5C46]" />
              )}
              Cek Ulang Database
            </button>
          </div>

          {status.error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#F5E1DA] px-4 py-3 text-sm text-[#8A422D]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{status.error}</span>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <SummaryMetric label="Courses" value={status.summary.courses} loading={status.loading} />
            <SummaryMetric label="Topics" value={status.summary.topics} loading={status.loading} />
            <SummaryMetric label="Tasks" value={status.summary.tasks} loading={status.loading} />
            <SummaryMetric
              label="Study Sessions"
              value={status.summary.studySessions}
              loading={status.loading}
            />
          </div>

          {!status.loading && status.ok && status.summary.courses === 0 && (
            <div className="mt-4 rounded-xl border border-[#EAE3D9] bg-[#F7ECD5] px-4 py-3 text-sm text-[#7A5A1E]">
              Tabel sudah aktif, tetapi belum ada mata kuliah untuk akun ini. Sesuaikan dan jalankan{' '}
              <code className="rounded bg-white/70 px-1.5 py-0.5 text-xs font-medium">
                supabase/seed_courses.sql
              </code>{' '}
              di Supabase SQL Editor untuk mengisi 8 mata kuliah (21 SKS).
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <Database className="h-4 w-4 text-[#7A5C46]" />
            <h3 className="text-base font-semibold text-[#3B2F2F]">Status Tabel &amp; RLS</h3>
          </div>

          {status.loading ? (
            <div className="flex items-center gap-2 text-sm text-[#8C7A6B] py-4">
              <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
              Memeriksa tabel di Supabase...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {status.tables.map((table) => (
                <div
                  key={table.tableName}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#3B2F2F]">{table.tableName}</p>
                    <p className="text-xs text-[#8C7A6B]">
                      {table.ok ? `${table.count} baris` : table.error}
                    </p>
                  </div>
                  {table.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2F5E38]" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#8A422D]" />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6">
          <h3 className="text-base font-semibold text-[#3B2F2F] mb-4">Tahapan Pengembangan</h3>
          <div className="space-y-2.5">
            {DEVELOPMENT_PHASES.map((phase) => (
              <div
                key={phase.id}
                className="flex flex-col gap-1.5 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#3B2F2F]">{phase.title}</p>
                  <p className="text-xs text-[#8C7A6B]">{phase.description}</p>
                </div>
                <span
                  className={`self-start shrink-0 rounded-full px-2.5 py-1 text-xs font-medium sm:self-center ${
                    phase.status === 'active'
                      ? 'bg-[#F7ECD5] text-[#7A5A1E]'
                      : 'bg-[#F5E1DA] text-[#8A422D]'
                  }`}
                >
                  {phase.status === 'active' ? 'Tahap Aktif' : 'Berikutnya'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}

function SummaryMetric({ label, value, loading }) {
  return (
    <div className="rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/70 px-4 py-3">
      <p className="text-xs font-medium text-[#8C7A6B]">{label}</p>
      <p className="mt-1 text-2xl font-bold text-[#3B2F2F]">{loading ? '—' : value}</p>
    </div>
  )
}

export default PhaseOneHome
