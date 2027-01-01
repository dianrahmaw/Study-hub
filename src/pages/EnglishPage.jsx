import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ExternalLink, Loader2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
import { useToast } from '../hooks/useToast'
import { supabase } from '../lib/supabase'
import { ENGLISH_DAYS } from '../lib/english'
import { ENGLISH_DAYS_ID } from '../lib/englishId'

// DB values match the existing Postgres CHECK constraints on public.english_progress.
const STATUS_KEYS = ['Belum Mulai', 'Sedang Belajar', 'Selesai']
const UNDERSTANDING_KEYS = ['', 'Belum Paham', 'Cukup Paham', 'Sangat Paham']

const EMPTY = { status: 'Belum Mulai', understanding: '', minutes: 20, done_on: '', notes: '' }
const field =
  'mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none transition'

function statusBadge(status) {
  if (status === 'Selesai') return 'bg-ok-bg text-ok-ink'
  if (status === 'Sedang Belajar') return 'bg-warn-bg text-warn-ink'
  return 'bg-surface-subtle text-ink-muted'
}

function Day({ item, saved, userId, onSaved }) {
  const { t } = useLanguage()
  const [form, setForm] = useState({ ...EMPTY, ...saved, done_on: saved?.done_on ?? '' })
  const [status, setStatus] = useState(form.status)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function save() {
    setBusy(true)
    const minutes = Math.min(600, Math.max(0, Math.round(Number(form.minutes) || 0)))
    const payload = {
      status: form.status,
      understanding: form.understanding,
      notes: form.notes,
      user_id: userId,
      day: item.day,
      minutes,
      done_on: form.done_on || null,
    }
    const { data, error } = await supabase
      .from('english_progress')
      .upsert(payload)
      .select()
      .single()
    setBusy(false)
    if (error) return toast.error(t.english.saveError(error.message))
    setStatus(form.status)
    onSaved(data ?? payload)
    toast.success(t.english.saved(item.day))
  }

  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 hover:bg-surface-subtle/50 transition">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm font-semibold text-ink tabular-nums">
            {t.english.day(item.day)}
          </span>
          <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusBadge(status)}`}>
            {t.labels.englishStatuses[status] ?? status}
          </span>
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-line bg-canvas/40 px-4 py-4 space-y-4 text-sm">
        <div className="space-y-2 max-w-[65ch]">
          <p className="text-ink leading-relaxed">{item.activity}</p>
          <a
            className="inline-flex items-center gap-1.5 text-accent font-medium hover:underline break-words"
            target="_blank"
            rel="noreferrer"
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(item.source)}`}
          >
            <span>
              {t.english.searchYt} {item.source}
            </span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          </a>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block font-medium text-ink">
            {t.english.status}
            <select className={field} value={form.status} onChange={set('status')}>
              {STATUS_KEYS.map((val) => (
                <option key={val} value={val}>
                  {t.labels.englishStatuses[val]}
                </option>
              ))}
            </select>
          </label>
          <label className="block font-medium text-ink">
            {t.english.understanding}
            <select className={field} value={form.understanding} onChange={set('understanding')}>
              {UNDERSTANDING_KEYS.map((val) => (
                <option key={val} value={val}>
                  {t.labels.englishUnderstanding[val]}
                </option>
              ))}
            </select>
          </label>
          <label className="block font-medium text-ink">
            {t.english.date}
            <input type="date" className={field} value={form.done_on} onChange={set('done_on')} />
          </label>
          <label className="block font-medium text-ink">
            {t.english.duration}
            <input
              type="number"
              min="0"
              max="600"
              className={field}
              value={form.minutes}
              onChange={set('minutes')}
            />
          </label>
        </div>

        <label className="block font-medium text-ink">
          {t.english.notes}
          <textarea
            rows={3}
            className={field}
            value={form.notes}
            onChange={set('notes')}
            placeholder={t.english.notesPlaceholder}
          />
        </label>

        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 transition cursor-pointer"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? t.common.saving : t.common.save}
        </button>
      </div>
    </details>
  )
}

export default function EnglishPage() {
  const { user } = useAuth()
  const { lang, t } = useLanguage()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    supabase
      .from('english_progress')
      .select('*')
      .then(({ data, error: err }) => {
        if (!active) return
        if (err) setError(err.message)
        else setRows(data)
      })
    return () => {
      active = false
    }
  }, [])

  const localizedDays = useMemo(() => {
    if (lang !== 'id') return ENGLISH_DAYS
    const idMap = new Map(ENGLISH_DAYS_ID.map((d) => [d.day, d]))
    return ENGLISH_DAYS.map((d) => {
      const tr = idMap.get(d.day)
      return tr ? { ...d, week: tr.week, activity: tr.activity } : d
    })
  }, [lang])

  function handleSaved(savedRow) {
    setRows((prev) => {
      const list = prev ?? []
      const exists = list.some((r) => r.day === savedRow.day)
      if (exists) {
        return list.map((r) => (r.day === savedRow.day ? savedRow : r))
      }
      return [...list, savedRow]
    })
  }

  if (error) {
    return (
      <div className="rounded-xl border border-bad-line bg-bad-bg px-4 py-3 text-sm text-bad-ink">
        {t.english.loadError(error)}
      </div>
    )
  }

  if (!rows) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-line bg-surface p-6 text-sm text-ink-muted">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        {t.english.loading}
      </div>
    )
  }

  const done = rows.filter((r) => r.status === 'Selesai')
  const minutes = done.reduce((sum, r) => sum + (Number(r.minutes) || 0), 0)
  const percent = Math.round((done.length / localizedDays.length) * 100)
  const weeks = [...new Set(localizedDays.map((d) => d.week))]

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.english.title}</h1>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">
            {t.english.subtitle(done.length, localizedDays.length, minutes)}
          </p>
        </div>

        <div className="max-w-md space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="text-xs text-ink-muted tabular-nums">{t.english.percentDone(percent)}</p>
        </div>
      </header>

      <div className="space-y-6">
        {weeks.map((week) => (
          <section key={week} className="space-y-2.5">
            <h2 className="text-base font-semibold text-ink">{week}</h2>
            <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
              {localizedDays
                .filter((d) => d.week === week)
                .map((d) => (
                  <Day
                    key={d.day}
                    item={d}
                    userId={user.id}
                    saved={rows.find((r) => r.day === d.day)}
                    onSaved={handleSaved}
                  />
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
