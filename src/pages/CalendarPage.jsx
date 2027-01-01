import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CalendarDays,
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
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { useToast } from '../hooks/useToast'
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  updateCalendarEvent,
} from '../lib/api'
import { EVENT_CATEGORIES, getOptionLabel } from '../lib/constants'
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

const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

function getCategoryTone(category) {
  return (
    EVENT_CATEGORIES.find((item) => item.value === category)?.tone ??
    'bg-[#EFE8DF] text-[#5C4534]'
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
  const toast = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [events, setEvents] = useState([])

  const [viewMode, setViewMode] = useState('month') // month | week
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
        setError(err instanceof Error ? err.message : 'Gagal memuat kalender akademik.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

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
      return new Intl.DateTimeFormat('id-ID', {
        month: 'long',
        year: 'numeric',
      }).format(anchorDate)
    }
    const first = weekDays[0].date
    const last = weekDays[6].date
    const fmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })
    return `${fmt.format(first)} – ${fmt.format(last)} ${last.getFullYear()}`
  }, [viewMode, anchorDate, weekDays])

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
      toast.error('Judul dan tanggal event wajib diisi.')
      return
    }
    if (form.start_time && form.end_time && form.end_time < form.start_time) {
      toast.error('Jam selesai tidak boleh lebih awal dari jam mulai.')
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
        toast.success('Event kalender diperbarui.')
      } else {
        const created = await createCalendarEvent(user.id, form)
        setEvents((prev) =>
          [...prev, created].sort((a, b) => a.event_date.localeCompare(b.event_date)),
        )
        setSelectedDateKey(created.event_date.slice(0, 10))
        toast.success('Event kalender ditambahkan.')
      }
      setModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan event.')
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
      toast.success('Event kalender dihapus.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus event.')
    } finally {
      setDeleting(false)
    }
  }

  const selectedDateFormatted = useMemo(() => {
    const parsed = parseLocalDate(selectedDateKey)
    if (!parsed) return selectedDateKey
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parsed)
  }, [selectedDateKey])

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#3B2F2F]">Academic Calendar</h1>
          <p className="mt-1 text-sm text-[#8C7A6B]">
            Deadline tugas muncul otomatis melalui relasi linked_task_id tanpa duplikasi.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateEvent(selectedDateKey)}
          className="self-start inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] transition cursor-pointer sm:self-center"
        >
          <Plus className="h-4 w-4" />
          Add Event
        </button>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#F5E1DA] px-4 py-3 text-sm text-[#8A422D]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Calendar Controls */}
      <section className="rounded-2xl border border-[#EAE3D9] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] p-2 text-[#3B2F2F] hover:border-[#7A5C46] cursor-pointer"
              aria-label="Sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2 className="min-w-[160px] text-center text-sm sm:text-base font-semibold text-[#3B2F2F] capitalize">
              {headerLabel}
            </h2>
            <button
              type="button"
              onClick={handleNext}
              className="rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] p-2 text-[#3B2F2F] hover:border-[#7A5C46] cursor-pointer"
              aria-label="Berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="ml-1 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#3B2F2F] hover:border-[#7A5C46] cursor-pointer"
            >
              Hari Ini
            </button>
          </div>

          <div className="inline-flex self-start rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] p-1 sm:self-center">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'month' ? 'bg-white text-[#7A5C46] shadow-xs' : 'text-[#8C7A6B]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'week' ? 'bg-white text-[#7A5C46] shadow-xs' : 'text-[#8C7A6B]'
              }`}
            >
              Weekly
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-10 text-sm text-[#8C7A6B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
            Memuat event kalender...
          </div>
        ) : (
          <>
            {/* Weekday header */}
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#8C7A6B]">
              {WEEKDAY_LABELS.map((day) => (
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
                      className={`min-h-[58px] sm:min-h-[88px] rounded-xl border p-1.5 text-left transition cursor-pointer flex flex-col ${
                        isSelected
                          ? 'border-[#7A5C46] bg-[#FAF8F5]'
                          : 'border-[#EAE3D9]/80 bg-white hover:border-[#D9C7B8]'
                      } ${!cell.inCurrentMonth ? 'opacity-45' : ''}`}
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                          isToday ? 'bg-[#7A5C46] text-white' : 'text-[#3B2F2F]'
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>

                      <div className="mt-1 space-y-1 hidden sm:block">
                        {cellEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className={`truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium ${getCategoryTone(ev.category)}`}
                          >
                            {ev.title}
                          </div>
                        ))}
                        {cellEvents.length > 2 && (
                          <p className="text-[10px] font-medium text-[#8C7A6B] px-1">
                            +{cellEvents.length - 2} lagi
                          </p>
                        )}
                      </div>

                      {cellEvents.length > 0 && (
                        <div className="mt-auto flex flex-wrap gap-1 pt-1 sm:hidden">
                          {cellEvents.slice(0, 3).map((ev) => (
                            <span
                              key={ev.id}
                              className="h-1.5 w-1.5 rounded-full bg-[#7A5C46]"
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
                      className={`min-h-[120px] rounded-xl border p-2.5 cursor-pointer transition ${
                        isSelected
                          ? 'border-[#7A5C46] bg-[#FAF8F5]'
                          : 'border-[#EAE3D9] bg-white hover:border-[#D9C7B8]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-medium text-[#8C7A6B] sm:hidden">
                          {new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(cell.date)}
                        </span>
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                            isToday ? 'bg-[#7A5C46] text-white' : 'text-[#3B2F2F]'
                          }`}
                        >
                          {cell.date.getDate()}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {cellEvents.length === 0 ? (
                          <p className="text-[11px] text-[#8C7A6B]/70">—</p>
                        ) : (
                          cellEvents.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setDetailEvent(ev)
                              }}
                              className={`w-full text-left rounded-lg px-2 py-1 text-[11px] font-medium ${getCategoryTone(ev.category)} cursor-pointer`}
                            >
                              <p className="truncate">{ev.title}</p>
                              {ev.start_time && (
                                <p className="text-[10px] opacity-80">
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

      {/* Selected Day Agenda */}
      <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[#7A5C46]" />
            <h2 className="text-base font-semibold text-[#3B2F2F]">
              Agenda • {selectedDateFormatted}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => openCreateEvent(selectedDateKey)}
            className="self-start inline-flex items-center gap-1.5 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#7A5C46] hover:border-[#7A5C46] cursor-pointer sm:self-center"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah di tanggal ini
          </button>
        </div>

        {selectedDayEvents.length === 0 ? (
          <p className="rounded-xl bg-[#FAF8F5] px-4 py-6 text-center text-xs text-[#8C7A6B]">
            Tidak ada agenda pada tanggal ini.
          </p>
        ) : (
          <div className="space-y-2.5">
            {selectedDayEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-3 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/50 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setDetailEvent(ev)}
                    className="text-left text-sm font-semibold text-[#3B2F2F] hover:text-[#7A5C46] cursor-pointer"
                  >
                    {ev.title}
                  </button>
                  {ev.description && (
                    <p className="mt-1 text-xs text-[#8C7A6B]">{ev.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getCategoryTone(ev.category)}`}
                    >
                      {getOptionLabel(EVENT_CATEGORIES, ev.category)}
                    </span>
                    {ev.start_time && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#8C7A6B]">
                        <Clock className="h-3 w-3" />
                        {formatTimeRange(ev.start_time, ev.end_time)}
                      </span>
                    )}
                    {ev.linked_task_id && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#EAE3D9] px-2 py-0.5 text-[10px] font-medium text-[#7A5C46]">
                        <Link2 className="h-3 w-3" />
                        Dari Task Manager
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {ev.linked_task_id ? (
                    <button
                      type="button"
                      onClick={() => navigate('/tasks')}
                      className="rounded-xl border border-[#EAE3D9] bg-white px-3 py-1.5 text-xs font-medium text-[#7A5C46] hover:border-[#7A5C46] cursor-pointer"
                    >
                      Ubah di Tasks
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditEvent(ev)}
                        className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-white hover:text-[#3B2F2F] cursor-pointer"
                        aria-label={`Edit ${ev.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#F5E1DA] hover:text-[#8A422D] cursor-pointer"
                        aria-label={`Hapus ${ev.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Event Detail Modal */}
      <Modal
        open={Boolean(detailEvent)}
        onClose={() => setDetailEvent(null)}
        title={detailEvent?.title ?? 'Detail Event'}
        subtitle={detailEvent ? formatShortDate(detailEvent.event_date) : ''}
      >
        {detailEvent && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${getCategoryTone(detailEvent.category)}`}
              >
                {getOptionLabel(EVENT_CATEGORIES, detailEvent.category)}
              </span>
              {detailEvent.start_time && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] border border-[#EAE3D9] px-2.5 py-0.5 text-xs text-[#8C7A6B]">
                  <Clock className="h-3 w-3" />
                  {formatTimeRange(detailEvent.start_time, detailEvent.end_time)}
                </span>
              )}
              {detailEvent.linked_task_id && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] border border-[#EAE3D9] px-2.5 py-0.5 text-xs text-[#7A5C46]">
                  <Link2 className="h-3 w-3" />
                  Tersinkron dari Task Manager
                </span>
              )}
            </div>

            {detailEvent.description ? (
              <p className="text-sm text-[#3B2F2F] leading-relaxed whitespace-pre-wrap">
                {detailEvent.description}
              </p>
            ) : (
              <p className="text-xs text-[#8C7A6B]">Tidak ada deskripsi tambahan.</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              {detailEvent.linked_task_id ? (
                <button
                  type="button"
                  onClick={() => {
                    setDetailEvent(null)
                    navigate('/tasks')
                  }}
                  className="rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] cursor-pointer"
                >
                  Buka di Task Manager
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(detailEvent)}
                    className="rounded-xl border border-[#E6C6BB] bg-[#F5E1DA] px-4 py-2 text-sm font-medium text-[#8A422D] cursor-pointer"
                  >
                    Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditEvent(detailEvent)}
                    className="rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] cursor-pointer"
                  >
                    Edit Event
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add/Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? 'Edit Event' : 'Add Calendar Event'}
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div>
            <label htmlFor="ev-title" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Judul Event
            </label>
            <input
              id="ev-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Contoh: UTS Pemrograman Berorientasi Objek"
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="ev-desc" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Deskripsi
            </label>
            <textarea
              id="ev-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Ruang ujian, materi yang diujikan, atau catatan..."
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-date" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Tanggal
              </label>
              <input
                id="ev-date"
                type="date"
                value={form.event_date}
                onChange={(e) => setForm((f) => ({ ...f, event_date: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
                required
              />
            </div>
            <div>
              <label htmlFor="ev-cat" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Kategori
              </label>
              <select
                id="ev-cat"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              >
                {EVENT_CATEGORIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-start" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Mulai (opsional)
              </label>
              <input
                id="ev-start"
                type="time"
                value={form.start_time}
                onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ev-end" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Selesai (opsional)
              </label>
              <input
                id="ev-end"
                type="time"
                value={form.end_time}
                onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-[#EAE3D9] px-4 py-2 text-sm font-medium text-[#3B2F2F] hover:bg-[#FAF8F5] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Hapus Event?"
        message={`Event "${deleteTarget?.title ?? ''}" akan dihapus dari kalender akademik.`}
      />
    </div>
  )
}

export default CalendarPage
