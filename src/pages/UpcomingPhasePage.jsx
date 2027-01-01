import { useEffect, useState } from 'react'
import { ArrowLeft, BarChart3, CalendarDays, Clock, Loader2, Settings } from 'lucide-react'
import { fetchTableCount } from '../lib/api'

const PAGE_META = {
  calendar: {
    title: 'Academic Calendar',
    phase: 'Phase 3 — Productivity',
    icon: CalendarDays,
    table: 'calendar_events',
    countLabel: 'event tersinkron / tersimpan di Supabase',
    description:
      'Tampilan Monthly & Weekly View beserta CRUD event akan dibangun pada Phase 3. Saat ini setiap tugas yang memiliki deadline sudah otomatis tersinkron ke tabel calendar_events melalui trigger database.',
  },
  tracker: {
    title: 'Study Tracker',
    phase: 'Phase 3 — Productivity',
    icon: Clock,
    table: 'study_sessions',
    countLabel: 'sesi belajar tercatat di Supabase',
    description:
      'Study Timer berbasis timestamp (25/45/60/Custom, Pause/Resume/Finish/Cancel) dan riwayat sesi belajar akan dibangun pada Phase 3.',
  },
  progress: {
    title: 'My Progress',
    phase: 'Phase 3 — Productivity',
    icon: BarChart3,
    table: 'topics',
    countLabel: 'topik terpantau di Supabase',
    description:
      'Analitik perbandingan delapan mata kuliah, statistik durasi, dan grafik aktivitas 7 hari terakhir akan dibangun pada Phase 3.',
  },
  settings: {
    title: 'Settings',
    phase: 'Phase 5 — Finalization',
    icon: Settings,
    table: 'settings',
    countLabel: 'konfigurasi akun aktif di Supabase',
    description:
      'Pengaturan profil, target belajar harian, tema, serta fitur Export/Import JSON (Backup & Restore) dan Reset dengan konfirmasi akan dibangun pada Phase 5.',
  },
}

export function UpcomingPhasePage({ pageId, navigate }) {
  const meta = PAGE_META[pageId] ?? PAGE_META.calendar
  const Icon = meta.icon
  const [state, setState] = useState({ table: null, count: null })
  const loading = state.table !== meta.table
  const count = state.table === meta.table ? state.count : null

  useEffect(() => {
    let mounted = true
    fetchTableCount(meta.table)
      .then((value) => {
        if (mounted) setState({ table: meta.table, count: value })
      })
      .catch(() => {
        if (mounted) setState({ table: meta.table, count: null })
      })

    return () => {
      mounted = false
    }
  }, [meta.table])

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#EAE3D9] bg-white p-6 sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#EAE3D9] bg-[#FAF8F5] text-[#7A5C46]">
          <Icon className="h-6 w-6" />
        </div>

        <span className="mt-4 inline-block rounded-full bg-[#F7ECD5] px-3 py-1 text-xs font-medium text-[#7A5A1E]">
          Dijadwalkan di {meta.phase}
        </span>

        <h1 className="mt-3 text-2xl font-bold text-[#3B2F2F]">{meta.title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#8C7A6B]">
          {meta.description}
        </p>

        <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-4 py-2.5 text-sm text-[#3B2F2F]">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
          ) : (
            <span className="font-bold text-[#7A5C46]">{count ?? '—'}</span>
          )}
          <span className="text-xs text-[#8C7A6B]">{meta.countLabel}</span>
        </div>

        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] transition cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Dashboard
          </button>
          <button
            type="button"
            onClick={() => navigate('/courses')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#3B2F2F] hover:border-[#D9C7B8] transition cursor-pointer"
          >
            Buka My Courses
          </button>
          <button
            type="button"
            onClick={() => navigate('/tasks')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#3B2F2F] hover:border-[#D9C7B8] transition cursor-pointer"
          >
            Buka Task Manager
          </button>
        </div>
      </section>
    </div>
  )
}

export default UpcomingPhasePage
