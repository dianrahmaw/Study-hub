import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Pause,
  Play,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { useToast } from '../hooks/useToast'
import {
  createStudySession,
  deleteStudySession,
  fetchAllTopics,
  fetchCourses,
  fetchStudySessions,
} from '../lib/api'
import { TIMER_PRESETS } from '../lib/constants'
import {
  formatClockTimer,
  formatDateTime,
  formatDuration,
} from '../lib/formatters'
import { mergeRowByUpdatedAt, removeRowById } from '../lib/realtime'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'

export function StudyTrackerPage() {
  const { user } = useAuth()
  const toast = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [courses, setCourses] = useState([])
  const [topics, setTopics] = useState([])
  const [sessions, setSessions] = useState([])

  // Pre-session setup
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [selectedTopicId, setSelectedTopicId] = useState('')
  const [durationMinutes, setDurationMinutes] = useState(25)
  const [customMinutes, setCustomMinutes] = useState('30')
  const [isCustomMode, setIsCustomMode] = useState(false)
  const [targetNote, setTargetNote] = useState('')

  // Timestamp-based timer state (accurate when tab is inactive)
  // status: idle | running | paused
  const [timerStatus, setTimerStatus] = useState('idle')
  const [plannedSeconds, setPlannedSeconds] = useState(25 * 60)
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)

  const sessionStartedAtRef = useRef(null)
  const segmentStartMsRef = useRef(null)
  const accumulatedElapsedMsRef = useRef(0)
  const plannedSecondsRef = useRef(25 * 60)

  // Save dialog after clicking Finish (or timer reaching 0)
  const [finishModalOpen, setFinishModalOpen] = useState(false)
  const [pendingSession, setPendingSession] = useState(null)
  const [sessionNotes, setSessionNotes] = useState('')
  const [savingSession, setSavingSession] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchCourses(), fetchAllTopics(), fetchStudySessions(100)])
      .then(([coursesData, topicsData, sessionsData]) => {
        if (cancelled) return
        setCourses(coursesData)
        setTopics(topicsData)
        setSessions(sessionsData)
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Gagal memuat data study tracker.')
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
      const [coursesData, topicsData, sessionsData] = await Promise.all([
        fetchCourses(),
        fetchAllTopics(),
        fetchStudySessions(100),
      ])
      setCourses(coursesData)
      setTopics(topicsData)
      setSessions(sessionsData)
    } catch {
      // Retain local state until connection recovers
    }
  }, [])

  useRealtimeSync('tracker', ['courses', 'topics', 'study_sessions'], {
    onEvent: (table, payload) => {
      if (table === 'courses') {
        if (payload.eventType === 'DELETE') {
          setCourses((prev) => removeRowById(prev, payload.old?.id))
        } else {
          setCourses((prev) =>
            mergeRowByUpdatedAt(prev, payload.new, (a, b) => a.sort_order - b.sort_order),
          )
        }
        return
      }
      if (table === 'topics') {
        if (payload.eventType === 'DELETE') {
          setTopics((prev) => removeRowById(prev, payload.old?.id))
        } else {
          setTopics((prev) =>
            mergeRowByUpdatedAt(prev, payload.new, (a, b) => a.sort_order - b.sort_order),
          )
        }
        return
      }
      if (table === 'study_sessions') {
        if (payload.eventType === 'DELETE') {
          setSessions((prev) => removeRowById(prev, payload.old?.id))
        } else {
          silentRefresh()
        }
      }
    },
    onRefetch: silentRefresh,
  })

  // Timestamp tick interval when running
  useEffect(() => {
    if (timerStatus !== 'running') return undefined

    const syncClock = () => {
      const now = Date.now()
      const currentSegmentMs = segmentStartMsRef.current ? now - segmentStartMsRef.current : 0
      const totalElapsedMs = accumulatedElapsedMsRef.current + currentSegmentMs
      const totalElapsedSec = Math.floor(totalElapsedMs / 1000)
      const nextRemaining = Math.max(0, plannedSecondsRef.current - totalElapsedSec)

      setElapsedSeconds(totalElapsedSec)
      setRemainingSeconds(nextRemaining)

      if (nextRemaining === 0 && plannedSecondsRef.current > 0) {
        accumulatedElapsedMsRef.current = totalElapsedMs
        segmentStartMsRef.current = null
        setTimerStatus('paused')
        setPendingSession({
          course_id: selectedCourseId || null,
          topic_id: selectedTopicId || null,
          duration_seconds: Math.max(1, totalElapsedSec),
          started_at: sessionStartedAtRef.current,
          finished_at: new Date().toISOString(),
        })
        setSessionNotes(targetNote)
        setFinishModalOpen(true)
      }
    }

    const intervalId = window.setInterval(syncClock, 500)
    document.addEventListener('visibilitychange', syncClock)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', syncClock)
    }
  }, [timerStatus, selectedCourseId, selectedTopicId, targetNote])

  const filteredTopics = useMemo(
    () => topics.filter((t) => t.course_id === selectedCourseId),
    [topics, selectedCourseId],
  )

  const totalStudySeconds = useMemo(
    () => sessions.reduce((sum, s) => sum + Number(s.duration_seconds ?? 0), 0),
    [sessions],
  )

  const activePlannedMinutes = isCustomMode
    ? Math.max(1, Math.min(360, Number(customMinutes) || 25))
    : durationMinutes

  function handleSelectPreset(minutes) {
    if (timerStatus !== 'idle') return
    const nextSec = minutes * 60
    setIsCustomMode(false)
    setDurationMinutes(minutes)
    setPlannedSeconds(nextSec)
    plannedSecondsRef.current = nextSec
    setRemainingSeconds(nextSec)
    setElapsedSeconds(0)
  }

  function handleCustomChange(value) {
    setCustomMinutes(value)
    if (timerStatus !== 'idle') return
    const parsed = Math.max(1, Math.min(360, Number(value) || 1))
    const nextSec = parsed * 60
    setPlannedSeconds(nextSec)
    plannedSecondsRef.current = nextSec
    setRemainingSeconds(nextSec)
  }

  function handleStart() {
    const plannedSec = activePlannedMinutes * 60
    plannedSecondsRef.current = plannedSec
    setPlannedSeconds(plannedSec)
    accumulatedElapsedMsRef.current = 0
    sessionStartedAtRef.current = new Date().toISOString()
    segmentStartMsRef.current = Date.now()
    setElapsedSeconds(0)
    setRemainingSeconds(plannedSec)
    setTimerStatus('running')
  }

  function handlePause() {
    if (timerStatus !== 'running') return
    if (segmentStartMsRef.current) {
      accumulatedElapsedMsRef.current += Date.now() - segmentStartMsRef.current
      segmentStartMsRef.current = null
    }
    const elapsedSec = Math.floor(accumulatedElapsedMsRef.current / 1000)
    setElapsedSeconds(elapsedSec)
    setRemainingSeconds(Math.max(0, plannedSecondsRef.current - elapsedSec))
    setTimerStatus('paused')
  }

  function handleResume() {
    if (timerStatus !== 'paused') return
    segmentStartMsRef.current = Date.now()
    setTimerStatus('running')
  }

  function handleFinishClick() {
    const nowMs = Date.now()
    const currentSegmentMs =
      timerStatus === 'running' && segmentStartMsRef.current
        ? nowMs - segmentStartMsRef.current
        : 0
    const totalElapsedSec = Math.floor(
      (accumulatedElapsedMsRef.current + currentSegmentMs) / 1000,
    )

    if (totalElapsedSec < 5) {
      toast.info('Sesi terlalu singkat (kurang dari 5 detik). Gunakan Cancel jika ingin membatalkan.')
      return
    }

    accumulatedElapsedMsRef.current += currentSegmentMs
    segmentStartMsRef.current = null
    setTimerStatus('paused')
    setElapsedSeconds(totalElapsedSec)

    setPendingSession({
      course_id: selectedCourseId || null,
      topic_id: selectedTopicId || null,
      duration_seconds: totalElapsedSec,
      started_at: sessionStartedAtRef.current || new Date(nowMs - totalElapsedSec * 1000).toISOString(),
      finished_at: new Date(nowMs).toISOString(),
    })
    setSessionNotes(targetNote)
    setFinishModalOpen(true)
  }

  function resetTimerToIdle() {
    const nextSec = activePlannedMinutes * 60
    sessionStartedAtRef.current = null
    segmentStartMsRef.current = null
    accumulatedElapsedMsRef.current = 0
    plannedSecondsRef.current = nextSec
    setPlannedSeconds(nextSec)
    setTimerStatus('idle')
    setElapsedSeconds(0)
    setRemainingSeconds(nextSec)
  }

  function handleCancel() {
    // Per PRD: cancelled session is NOT saved
    resetTimerToIdle()
    setFinishModalOpen(false)
    setPendingSession(null)
    toast.info('Sesi dibatalkan dan tidak dicatat.')
  }

  async function handleSaveSession(event) {
    event.preventDefault()
    if (!pendingSession || !user?.id) return
    setSavingSession(true)
    try {
      const saved = await createStudySession(user.id, {
        ...pendingSession,
        notes: sessionNotes,
      })
      setSessions((prev) => [saved, ...prev])
      setFinishModalOpen(false)
      setPendingSession(null)
      setSessionNotes('')
      setTargetNote('')
      resetTimerToIdle()
      toast.success('Sesi belajar berhasil disimpan.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan sesi belajar.')
    } finally {
      setSavingSession(false)
    }
  }

  async function handleConfirmDeleteSession() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteStudySession(deleteTarget.id)
      setSessions((prev) => prev.filter((s) => s.id !== deleteTarget.id))
      setDeleteTarget(null)
      toast.success('Riwayat sesi dihapus.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus riwayat sesi.')
    } finally {
      setDeleting(false)
    }
  }

  const progressRatio =
    timerStatus === 'idle'
      ? 0
      : Math.min(100, Math.round((elapsedSeconds / Math.max(1, plannedSeconds)) * 100))

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-[#3B2F2F]">Study Tracker</h1>
        <p className="mt-1 text-sm text-[#8C7A6B]">
          Timer berbasis timestamp tetap akurat meski tab browser berpindah. Total tercatat:{' '}
          <strong className="text-[#3B2F2F]">{formatDuration(totalStudySeconds)}</strong> ({sessions.length} sesi).
        </p>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#F5E1DA] px-4 py-3 text-sm text-[#8A422D]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Timer Card */}
        <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6 lg:col-span-3 space-y-5">
          {/* Presets */}
          <div className="flex flex-wrap items-center gap-2">
            {TIMER_PRESETS.map((preset) => {
              const active = !isCustomMode && durationMinutes === preset
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={timerStatus !== 'idle'}
                  onClick={() => handleSelectPreset(preset)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[#7A5C46] text-white'
                      : 'border border-[#EAE3D9] bg-[#FAF8F5] text-[#3B2F2F] hover:border-[#D9C7B8]'
                  }`}
                >
                  {preset} Menit
                </button>
              )
            })}
            <button
              type="button"
              disabled={timerStatus !== 'idle'}
              onClick={() => {
                setIsCustomMode(true)
                const parsed = Math.max(1, Math.min(360, Number(customMinutes) || 30))
                const nextSec = parsed * 60
                setPlannedSeconds(nextSec)
                plannedSecondsRef.current = nextSec
                setRemainingSeconds(nextSec)
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isCustomMode
                  ? 'bg-[#7A5C46] text-white'
                  : 'border border-[#EAE3D9] bg-[#FAF8F5] text-[#3B2F2F] hover:border-[#D9C7B8]'
              }`}
            >
              Custom
            </button>
            {isCustomMode && (
              <input
                type="number"
                min={1}
                max={360}
                disabled={timerStatus !== 'idle'}
                value={customMinutes}
                onChange={(e) => handleCustomChange(e.target.value)}
                aria-label="Durasi custom dalam menit"
                className="w-20 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-semibold text-[#3B2F2F] focus:border-[#7A5C46] focus:outline-none disabled:opacity-50"
              />
            )}
          </div>

          {/* Clock Display */}
          <div className="rounded-2xl border border-[#EAE3D9] bg-[#FAF8F5] py-8 px-4 text-center">
            <p className="text-xs font-medium uppercase tracking-wider text-[#8C7A6B]">
              {timerStatus === 'running'
                ? 'Sedang Belajar'
                : timerStatus === 'paused'
                  ? 'Dijeda'
                  : 'Siap Memulai'}
            </p>
            <p className="mt-2 font-mono text-5xl sm:text-6xl font-bold tracking-tight text-[#3B2F2F]">
              {formatClockTimer(remainingSeconds)}
            </p>
            <div className="mx-auto mt-5 h-2 w-full max-w-xs overflow-hidden rounded-full bg-[#EAE3D9]">
              <div
                className="h-full rounded-full bg-[#7A5C46] transition-[width] duration-300"
                style={{ width: `${progressRatio}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[#8C7A6B]">
              Berjalan: {formatClockTimer(elapsedSeconds)} • Target: {activePlannedMinutes} menit
            </p>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {timerStatus === 'idle' && (
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] transition cursor-pointer"
              >
                <Play className="h-4 w-4" />
                Start
              </button>
            )}

            {timerStatus === 'running' && (
              <button
                type="button"
                onClick={handlePause}
                className="inline-flex items-center gap-2 rounded-xl border border-[#EAE3D9] bg-[#F7ECD5] px-5 py-2.5 text-sm font-semibold text-[#7A5A1E] hover:brightness-95 transition cursor-pointer"
              >
                <Pause className="h-4 w-4" />
                Pause
              </button>
            )}

            {timerStatus === 'paused' && (
              <button
                type="button"
                onClick={handleResume}
                className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] transition cursor-pointer"
              >
                <Play className="h-4 w-4" />
                Resume
              </button>
            )}

            {timerStatus !== 'idle' && (
              <>
                <button
                  type="button"
                  onClick={handleFinishClick}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#C8DAC9] bg-[#E3EDE4] px-5 py-2.5 text-sm font-semibold text-[#2F5E38] hover:brightness-95 transition cursor-pointer"
                >
                  <Square className="h-4 w-4" />
                  Finish
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E6C6BB] bg-[#F5E1DA] px-4 py-2.5 text-sm font-medium text-[#8A422D] hover:brightness-95 transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              </>
            )}
          </div>
        </section>

        {/* Pre-Session Form */}
        <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#7A5C46]" />
            <h2 className="text-base font-semibold text-[#3B2F2F]">Pengaturan Sesi</h2>
          </div>

          <div>
            <label htmlFor="st-course" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Mata Kuliah
            </label>
            <select
              id="st-course"
              disabled={timerStatus !== 'idle'}
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value)
                setSelectedTopicId('')
              }}
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none disabled:opacity-60"
            >
              <option value="">Umum / Tanpa Mata Kuliah</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} — {course.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="st-topic" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Materi (Opsional)
            </label>
            <select
              id="st-topic"
              disabled={timerStatus !== 'idle' || !selectedCourseId}
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none disabled:opacity-60"
            >
              <option value="">Pilih topik (opsional)</option>
              {filteredTopics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="st-target" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Target Belajar
            </label>
            <textarea
              id="st-target"
              rows={4}
              value={targetNote}
              onChange={(e) => setTargetNote(e.target.value)}
              placeholder="Contoh: Memahami konsep Encapsulation dan menyelesaikan 2 latihan soal."
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 p-3 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
            />
          </div>

          <p className="text-[11px] text-[#8C7A6B] leading-relaxed">
            Sesi yang dibatalkan (Cancel) tidak akan dihitung sebagai sesi selesai dan tidak disimpan
            ke database.
          </p>
        </section>
      </div>

      {/* Study History */}
      <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5">
        <h2 className="text-base font-semibold text-[#3B2F2F] mb-4">Study History</h2>

        {loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-[#8C7A6B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
            Memuat riwayat sesi belajar...
          </div>
        ) : sessions.length === 0 ? (
          <p className="rounded-xl bg-[#FAF8F5] px-4 py-8 text-center text-xs text-[#8C7A6B]">
            Belum ada sesi belajar tercatat. Mulai sesi pertamamu menggunakan timer di atas.
          </p>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-col gap-2 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/50 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#3B2F2F]">
                      {session.courses?.name || 'Belajar Umum'}
                    </span>
                    <span className="rounded-full bg-[#E3EDE4] px-2.5 py-0.5 text-xs font-semibold text-[#2F5E38]">
                      {formatDuration(session.duration_seconds)}
                    </span>
                  </div>
                  {session.topics?.title && (
                    <p className="mt-0.5 text-xs font-medium text-[#7A5C46]">
                      {session.topics.title}
                    </p>
                  )}
                  {session.notes && (
                    <p className="mt-1 text-xs text-[#8C7A6B]">{session.notes}</p>
                  )}
                  <p className="mt-1 text-[11px] text-[#8C7A6B]">
                    {formatDateTime(session.finished_at)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(session)}
                  className="self-start rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#F5E1DA] hover:text-[#8A422D] cursor-pointer sm:self-center"
                  aria-label="Hapus riwayat sesi"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Save Finished Session Modal */}
      <Modal
        open={finishModalOpen}
        onClose={() => setFinishModalOpen(false)}
        title="Simpan Sesi Belajar"
        subtitle={
          pendingSession
            ? `Durasi aktual: ${formatClockTimer(pendingSession.duration_seconds)}`
            : ''
        }
      >
        <form onSubmit={handleSaveSession} className="space-y-4">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#E3EDE4] px-4 py-3 text-sm text-[#2F5E38]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Sesi belajar selesai! Simpan catatan untuk melengkapi riwayatmu.</span>
          </div>
          <div>
            <label htmlFor="st-notes" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Catatan Belajar
            </label>
            <textarea
              id="st-notes"
              rows={4}
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="Apa yang sudah dipelajari atau masih perlu diulang?"
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 p-3 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-xl border border-[#E6C6BB] bg-[#F5E1DA] px-4 py-2 text-sm font-medium text-[#8A422D] cursor-pointer"
            >
              Buang Sesi
            </button>
            <button
              type="submit"
              disabled={savingSession}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 cursor-pointer"
            >
              {savingSession && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Sesi
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteSession}
        loading={deleting}
        title="Hapus Riwayat Sesi?"
        message="Sesi belajar ini akan dihapus permanen dari statistik belajar Anda."
      />
    </div>
  )
}

export default StudyTrackerPage
