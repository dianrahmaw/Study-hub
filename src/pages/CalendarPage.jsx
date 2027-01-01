import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { useToast } from '../hooks/useToast'
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  updateCalendarEvent,
} from '../lib/api'
import { EVENT_CATEGORIES } from '../lib/constants'
import {
  formatShortDate,
  formatTimeRange,
  getTodayLocalDate,
  parseLocalDate,
  toLocalDateKey,
} from '../lib/formatters'
import { mergeRowByUpdatedAt, removeRowById } from '../lib/realtime'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'

const inputCls =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none transition'

function getCategoryTone(category) {
  return (
    EVENT_CATEGORIES.find((item) => item.value === category)?.tone ??
    'bg-surface-subtle text-ink-muted'
  )
}

function getMondayStart(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = copy.getDay()
  const diff = day === 0 ? -6 : 1 - day
  copy.setDate(copy.getDate() + diff)
  return copy
}

function buildMonthGrid(anchorDate) {
  const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1)
  const start = getMondayStart(firstOfMonth)
  const cells = []
  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    cells.push({
      date: cellDate,
      key: toLocalDateKey(cellDate),
      inCurrentMonth: cellDate.getMonth() === anchorDate.getMonth(),
    })
  }
  return cells
}

function buildWeekDays(anchorDate) {
  const monday = getMondayStart(anchorDate)
  return Array.from({ length: 7 }, (_, i) => {
    const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
    return {
      date: dayDate,
      key: toLocalDateKey(dayDate),
      inCurrentMonth: dayDate.getMonth() === anchorDate.getMonth(),
    }
  })
}

export function CalendarPage({ navigate }) {
  const { user } = useAuth()
  const { lang, t } = useLanguage()
  const toast = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [events, setEvents] = useState([])

  const [viewMode, setViewMode] = useState('month')
  const [anchorDate, setAnchorDate] = useState(() => getTodayLocalDate())
  const [selectedDateKey, setSelectedDateKey] = useState(() => toLocalDateKey(getTodayLocalDate()))

  const [detailEvent, setDetailEvent] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'study_schedule',
    event_date: toLocalDateKey(getTodayLocalDate()),
    start_time: '',
    end_time: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchCalendarEvents()
      .then((data) => {
        if (cancelled) return
        setEvents(data)
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : t.dashboard.loadError)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [t.dashboard.loadError])

  const silentRefresh = useCallback(async () => {
    try {
      const data = await fetchCalendarEvents()
      setEvents(data)
    } catch {
      // Retain local events until connection recovers
    }
  }, [])

  useRealtimeSync('calendar', ['calendar_events'], {
    onEvent: (_table, payload) => {
      if (payload.eventType === 'DELETE') {
        setEvents((prev) => removeRowById(prev, payload.old?.id))
      } else {
        setEvents((prev) =>
          mergeRowByUpdatedAt(prev, payload.new, (a, b) =>
            (a.event_date ?? '').localeCompare(b.event_date ?? ''),
          ),
        )
      }
    },
    onRefetch: silentRefresh,
  })

  const todayKey = useMemo(() => toLocalDateKey(getTodayLocalDate()), [])

  const eventsByDate = useMemo(() => {
    const map = new Map()
    for (const ev of events) {
      const key = (ev.event_date ?? '').slice(0, 10)
      if (!key) continue
      const list = map.get(key) ?? []
      list.push(ev)
      map.set(key, list)
    }
    return map
  }, [events])

  const monthCells = useMemo(() => buildMonthGrid(anchorDate), [anchorDate])
  const weekDays = useMemo(() => buildWeekDays(anchorDate), [anchorDate])

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(selectedDateKey) ?? [],
    [eventsByDate, selectedDateKey],
  )

  const headerLabel = useMemo(() => {
    if (viewMode === 'month') {
      return new Intl.DateTimeFormat(t.locale, {
        month: 'long',
        year: 'numeric',
      }).format(anchorDate)
    }
    const first = weekDays[0].date
    const last = weekDays[6].date
    const fmt = new Intl.DateTimeFormat(t.locale, { day: 'numeric', month: 'short' })
    return `${fmt.format(first)} – ${fmt.format(last)} ${last.getFullYear()}`
  }, [viewMode, anchorDate, weekDays, t.locale])

  function handlePrev() {
    setAnchorDate((prev) =>
      viewMode === 'month'
        ? new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
        : new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 7),
    )
  }

  function handleNext() {
    setAnchorDate((prev) =>
      viewMode === 'month'
        ? new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
        : new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 7),
    )
  }

  function handleToday() {
    const today = getTodayLocalDate()
    setAnchorDate(today)
    setSelectedDateKey(toLocalDateKey(today))
  }

  function openCreateEvent(dateKey = selectedDateKey) {
    setEditingEvent(null)
    setForm({
      title: '',
      description: '',
      category: 'study_schedule',
      event_date: dateKey,
      start_time: '',
      end_time: '',
    })
    setModalOpen(true)
  }

  function openEditEvent(ev) {
    setDetailEvent(null)
    setEditingEvent(ev)
    setForm({
      title: ev.title,
      description: ev.description ?? '',
      category: ev.category,
      event_date: (ev.event_date ?? '').slice(0, 10),
      start_time: ev.start_time ? ev.start_time.slice(0, 5) : '',
      end_time: ev.end_time ? ev.end_time.slice(0, 5) : '',
    })
    setModalOpen(true)
  }

  async function handleSaveEvent(event) {
    event.preventDefault()
    if (!form.title.trim() || !form.event_date) {
      toast.error(t.calendar.requiredError)
      return
    }
    if (form.start_time && form.end_time && form.end_time < form.start_time) {
      toast.error(t.calendar.timeError)
      return
    }

    setSaving(true)
    try {
      if (editingEvent) {
        const updated = await updateCalendarEvent(editingEvent.id, form)
        setEvents((prev) =>
          prev
            .map((e) => (e.id === updated.id ? updated : e))
            .sort((a, b) => a.event_date.localeCompare(b.event_date)),
        )
        toast.success(t.calendar.savedEdit)
      } else {
        const created = await createCalendarEvent(user.id, form)
        setEvents((prev) =>
          [...prev, created].sort((a, b) => a.event_date.localeCompare(b.event_date)),
        )
        setSelectedDateKey(created.event_date.slice(0, 10))
        toast.success(t.calendar.savedNew)
      }
      setModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.calendar.saveError)
    } finally {
      setSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteCalendarEvent(deleteTarget.id)
      setEvents((prev) => prev.filter((e) => e.id !== deleteTarget.id))
      setDetailEvent(null)
      setDeleteTarget(null)
      toast.success(t.calendar.deleted)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.calendar.deleteError)
    } finally {
      setDeleting(false)
    }
  }

  const selectedDateFormatted = useMemo(() => {
    const parsed = parseLocalDate(selectedDateKey)
    if (!parsed) return selectedDateKey
    return new Intl.DateTimeFormat(t.locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed)
  }, [selectedDateKey, t.locale])

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.calendar.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t.calendar.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => openCreateEvent(selectedDateKey)}
          className="self-start inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition cursor-pointer sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          {t.calendar.addEvent}
        </button>
      </header>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-bad-line bg-bad-bg px-4 py-3 text-sm text-bad-ink">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrev}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink hover:bg-surface-subtle cursor-pointer"
                aria-label="Previous"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="min-w-[140px] text-center text-sm sm:text-base font-semibold text-ink capitalize">
                {headerLabel}
              </h2>
              <button
                type="button"
                onClick={handleNext}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink hover:bg-surface-subtle cursor-pointer"
                aria-label="Next"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleToday}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-subtle cursor-pointer"
            >
              {t.calendar.today}
            </button>
          </div>

          <div className="inline-flex self-start rounded-lg bg-surface-subtle p-1 sm:self-center">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'month' ? 'bg-surface text-ink' : 'text-ink-muted'
              }`}
            >
              {t.calendar.month}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'week' ? 'bg-surface text-ink' : 'text-ink-muted'
              }`}
            >
              {t.calendar.week}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-10 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            {t.calendar.loading}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-ink-muted">
              {t.calendar.weekdays.map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>

            {viewMode === 'month' ? (
              <div className="grid grid-cols-7 gap-1">
                {monthCells.map((cell) => {
                  const cellEvents = eventsByDate.get(cell.key) ?? []
                  const isToday = cell.key === todayKey
                  const isSelected = cell.key === selectedDateKey
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelectedDateKey(cell.key)}
                      className={`min-h-[52px] sm:min-h-[84px] rounded-lg border p-1.5 text-left transition cursor-pointer flex flex-col tabular-nums ${
                        isSelected
                          ? 'border-accent bg-accent-soft/60'
                          : 'border-transparent hover:bg-surface-subtle/60'
                      } ${!cell.inCurrentMonth ? 'opacity-40' : ''}`}
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                          isToday ? 'bg-accent text-accent-ink' : 'text-ink'
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>

                      <div className="mt-1 space-y-1 hidden sm:block">
                        {cellEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className={`truncate rounded px-1.5 py-0.5 text-xs font-medium ${getCategoryTone(ev.category)}`}
                          >
                            {ev.title}
                          </div>
                        ))}
                        {cellEvents.length > 2 && (
                          <p className="text-xs text-ink-muted px-1">
                            {t.calendar.more(cellEvents.length - 2)}
                          </p>
                        )}
                      </div>

                      {cellEvents.length > 0 && (
                        <div className="mt-auto flex flex-wrap gap-1 pt-1 sm:hidden">
                          {cellEvents.slice(0, 3).map((ev) => (
                            <span
                              key={ev.id}
                              className="h-1.5 w-1.5 rounded-full bg-accent"
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
                {weekDays.map((cell) => {
                  const cellEvents = eventsByDate.get(cell.key) ?? []
                  const isToday = cell.key === todayKey
                  const isSelected = cell.key === selectedDateKey
                  return (
                    <div
                      key={cell.key}
                      onClick={() => setSelectedDateKey(cell.key)}
                      className={`min-h-[112px] rounded-xl border p-2.5 cursor-pointer transition ${
                        isSelected
                          ? 'border-accent bg-accent-soft/50'
                          : 'border-line bg-surface hover:bg-surface-subtle/40'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-ink-muted sm:hidden">
                          {new Intl.DateTimeFormat(t.locale, { weekday: 'long' }).format(cell.date)}
                        </span>
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                            isToday ? 'bg-accent text-accent-ink' : 'text-ink'
                          }`}
                        >
                          {cell.date.getDate()}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {cellEvents.length === 0 ? (
                          <p className="text-xs text-ink-muted/60">{t.calendar.noEvents}</p>
                        ) : (
                          cellEvents.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setDetailEvent(ev)
                              }}
                              className={`w-full text-left rounded-md px-2 py-1 text-xs font-medium ${getCategoryTone(ev.category)} cursor-pointer`}
                            >
                              <p className="truncate">{ev.title}</p>
                              {ev.start_time && (
                                <p className="text-xs opacity-80 tabular-nums">
                                  {formatTimeRange(ev.start_time, ev.end_time)}
                                </p>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-ink">{selectedDateFormatted}</h2>
          <button
            type="button"
            onClick={() => openCreateEvent(selectedDateKey)}
            className="self-start inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent-soft cursor-pointer sm:self-auto"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.calendar.addOnDay}
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
          {selectedDayEvents.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-ink-muted">
              {t.calendar.emptyDay}
            </p>
          ) : (
            selectedDayEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setDetailEvent(ev)}
                    className="text-left text-sm font-semibold text-ink hover:text-accent cursor-pointer"
                  >
                    {ev.title}
                  </button>
                  {ev.description && (
                    <p className="mt-1 text-sm text-ink-muted">{ev.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${getCategoryTone(ev.category)}`}
                    >
                      {t.labels.eventCategories[ev.category] ?? ev.category}
                    </span>
                    {ev.start_time && (
                      <span className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                        <Clock className="h-3.5 w-3.5" />
                        {formatTimeRange(ev.start_time, ev.end_time)}
                      </span>
                    )}
                    {ev.linked_task_id && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-xs text-ink-muted">
                        <Link2 className="h-3 w-3" />
                        {t.calendar.fromTasks}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {ev.linked_task_id ? (
                    <button
                      type="button"
                      onClick={() => navigate('/tasks')}
                      className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent-soft cursor-pointer"
                    >
                      {t.calendar.editInTasks}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditEvent(ev)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                        aria-label={`${t.common.edit} ${ev.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-bad-bg hover:text-bad-ink cursor-pointer"
                        aria-label={`${t.common.delete} ${ev.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <Modal
        open={Boolean(detailEvent)}
        onClose={() => setDetailEvent(null)}
        title={detailEvent?.title ?? t.calendar.detailFallback}
        subtitle={detailEvent ? formatShortDate(detailEvent.event_date, lang) : ''}
      >
        {detailEvent && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <span
                className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${getCategoryTone(detailEvent.category)}`}
              >
                {t.labels.eventCategories[detailEvent.category] ?? detailEvent.category}
              </span>
              {detailEvent.start_time && (
                <span className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-xs text-ink-muted tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  {formatTimeRange(detailEvent.start_time, detailEvent.end_time)}
                </span>
              )}
              {detailEvent.linked_task_id && (
                <span className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-xs text-ink-muted">
                  <Link2 className="h-3 w-3" />
                  {t.calendar.syncedFromTasks}
                </span>
              )}
            </div>

            {detailEvent.description ? (
              <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">
                {detailEvent.description}
              </p>
            ) : (
              <p className="text-sm text-ink-muted">{t.calendar.noNotes}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              {detailEvent.linked_task_id ? (
                <button
                  type="button"
                  onClick={() => {
                    setDetailEvent(null)
                    navigate('/tasks')
                  }}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
                >
                  {t.calendar.openInTasks}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(detailEvent)}
                    className="rounded-lg border border-bad-line bg-bad-bg px-4 py-2 text-sm font-medium text-bad-ink cursor-pointer"
                  >
                    {t.common.delete}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditEvent(detailEvent)}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
                  >
                    {t.calendar.editEvent}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? t.calendar.editEvent : t.calendar.addEvent}
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div>
            <label htmlFor="ev-title" className="block text-sm font-medium text-ink mb-1">
              {t.calendar.fieldTitle}
            </label>
            <input
              id="ev-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder={t.calendar.titlePlaceholder}
              className={inputCls}
              required
            />
          </div>

          <div>
            <label htmlFor="ev-desc" className="block text-sm font-medium text-ink mb-1">
              {t.calendar.fieldNotes}
            </label>
            <textarea
              id="ev-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder={t.calendar.notesPlaceholder}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-date" className="block text-sm font-medium text-ink mb-1">
                {t.calendar.fieldDate}
              </label>
              <input
                id="ev-date"
                type="date"
                value={form.event_date}
                onChange={(e) => setForm((f) => ({ ...f, event_date: e.target.value }))}
                className={inputCls}
                required
              />
            </div>
            <div>
              <label htmlFor="ev-cat" className="block text-sm font-medium text-ink mb-1">
                {t.calendar.fieldCategory}
              </label>
              <select
                id="ev-cat"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className={inputCls}
              >
                {EVENT_CATEGORIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t.labels.eventCategories[opt.value]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-start" className="block text-sm font-medium text-ink mb-1">
                {t.calendar.fieldStart}
              </label>
              <input
                id="ev-start"
                type="time"
                value={form.start_time}
                onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="ev-end" className="block text-sm font-medium text-ink mb-1">
                {t.calendar.fieldEnd}
              </label>
              <input
                id="ev-end"
                type="time"
                value={form.end_time}
                onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={t.calendar.deleteTitle}
        message={t.calendar.deleteMsg(deleteTarget?.title ?? '')}
      />
    </div>
  )
}

export default CalendarPage
