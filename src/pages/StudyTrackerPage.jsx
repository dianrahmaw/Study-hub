import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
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

const inputCls =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none disabled:opacity-60 transition'

export function StudyTrackerPage({ onSessionSaved }) {
  const { user } = useAuth()
  const { lang, t } = useLanguage()
  const toast = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [courses, setCourses] = useState([])
  const [topics, setTopics] = useState([])
  const [sessions, setSessions] = useState([])

  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [selectedTopicId, setSelectedTopicId] = useState('')
  const [durationMinutes, setDurationMinutes] = useState(25)
  const [customMinutes, setCustomMinutes] = useState('30')
  const [isCustomMode, setIsCustomMode] = useState(false)
  const [targetNote, setTargetNote] = useState('')

  const [timerStatus, setTimerStatus] = useState('idle')
  const [plannedSeconds, setPlannedSeconds] = useState(25 * 60)
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)

  const sessionStartedAtRef = useRef(null)
  const segmentStartMsRef = useRef(null)
  const accumulatedElapsedMsRef = useRef(0)
  const plannedSecondsRef = useRef(25 * 60)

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
    () => topics.filter((topic) => topic.course_id === selectedCourseId),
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
      toast.info(t.tracker.tooShort)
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
      started_at:
        sessionStartedAtRef.current || new Date(nowMs - totalElapsedSec * 1000).toISOString(),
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
    resetTimerToIdle()
    setFinishModalOpen(false)
    setPendingSession(null)
    toast.info(t.tracker.canceled)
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
      toast.success(t.tracker.saved)
      onSessionSaved?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.tracker.saveError)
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
      toast.success(t.tracker.deleted)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.tracker.deleteError)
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
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.tracker.title}</h1>
        <p className="mt-1 text-sm text-ink-muted tabular-nums">
          {t.tracker.subtitle(formatDuration(totalStudySeconds, lang), sessions.length)}
        </p>
      </header>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-bad-line bg-bad-bg px-4 py-3 text-sm text-bad-ink">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:col-span-3 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {TIMER_PRESETS.map((preset) => {
              const active = !isCustomMode && durationMinutes === preset
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={timerStatus !== 'idle'}
                  onClick={() => handleSelectPreset(preset)}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed tabular-nums ${
                    active
                      ? 'bg-accent text-accent-ink'
                      : 'border border-line bg-surface text-ink hover:bg-surface-subtle'
                  }`}
                >
                  {preset} {t.tracker.min}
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
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isCustomMode
                  ? 'bg-accent text-accent-ink'
                  : 'border border-line bg-surface text-ink hover:bg-surface-subtle'
              }`}
            >
              {t.tracker.custom}
            </button>
            {isCustomMode && (
              <input
                type="number"
                min={1}
                max={360}
                disabled={timerStatus !== 'idle'}
                value={customMinutes}
                onChange={(e) => handleCustomChange(e.target.value)}
                aria-label={t.tracker.custom}
                className="w-24 rounded-lg border border-line bg-surface px-3 py-1.5 text-base sm:text-sm font-medium text-ink tabular-nums focus:border-accent focus:outline-none disabled:opacity-50"
              />
            )}
          </div>

          <div className="py-6 sm:py-8 text-center">
            <p className="text-sm font-medium text-ink-muted">
              {timerStatus === 'running'
                ? t.tracker.running
                : timerStatus === 'paused'
                  ? t.tracker.paused
                  : t.tracker.ready}
            </p>
            <p className="mt-2 text-[clamp(3.25rem,14vw,4.75rem)] font-semibold leading-none tracking-tight text-ink tabular-nums">
              {formatClockTimer(remainingSeconds)}
            </p>
            <div className="mx-auto mt-6 h-2 w-full max-w-sm overflow-hidden rounded-full bg-surface-subtle">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-300"
                style={{ width: `${progressRatio}%` }}
              />
            </div>
            <p className="mt-2.5 text-xs text-ink-muted tabular-nums">
              {t.tracker.elapsed(formatClockTimer(elapsedSeconds), activePlannedMinutes)}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {timerStatus === 'idle' && (
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-7 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition cursor-pointer"
              >
                <Play className="h-4 w-4" />
                {t.tracker.start}
              </button>
            )}

            {timerStatus === 'running' && (
              <button
                type="button"
                onClick={handlePause}
                className="inline-flex items-center gap-2 rounded-lg border border-warn-line bg-warn-bg px-5 py-2.5 text-sm font-semibold text-warn-ink hover:opacity-90 transition cursor-pointer"
              >
                <Pause className="h-4 w-4" />
                {t.tracker.pause}
              </button>
            )}

            {timerStatus === 'paused' && (
              <button
                type="button"
                onClick={handleResume}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition cursor-pointer"
              >
                <Play className="h-4 w-4" />
                {t.tracker.resume}
              </button>
            )}

            {timerStatus !== 'idle' && (
              <>
                <button
                  type="button"
                  onClick={handleFinishClick}
                  className="inline-flex items-center gap-2 rounded-lg border border-ok-line bg-ok-bg px-5 py-2.5 text-sm font-semibold text-ok-ink hover:opacity-90 transition cursor-pointer"
                >
                  <Square className="h-4 w-4" />
                  {t.tracker.finish}
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink-muted hover:bg-bad-bg hover:text-bad-ink transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  {t.common.cancel}
                </button>
              </>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 lg:col-span-2 space-y-4">
          <h2 className="text-base font-semibold text-ink">{t.tracker.setupTitle}</h2>

          <div>
            <label htmlFor="st-course" className="block text-sm font-medium text-ink mb-1">
              {t.tracker.fieldCourse}
            </label>
            <select
              id="st-course"
              disabled={timerStatus !== 'idle'}
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value)
                setSelectedTopicId('')
              }}
              className={inputCls}
            >
              <option value="">{t.tracker.generalStudy}</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} {course.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="st-topic" className="block text-sm font-medium text-ink mb-1">
              {t.tracker.fieldTopic}
            </label>
            <select
              id="st-topic"
              disabled={timerStatus !== 'idle' || !selectedCourseId}
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              className={inputCls}
            >
              <option value="">{t.tracker.chooseTopic}</option>
              {filteredTopics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="st-target" className="block text-sm font-medium text-ink mb-1">
              {t.tracker.fieldGoal}
            </label>
            <textarea
              id="st-target"
              rows={3}
              value={targetNote}
              onChange={(e) => setTargetNote(e.target.value)}
              placeholder={t.tracker.goalPlaceholder}
              className={inputCls}
            />
          </div>

          <p className="text-xs text-ink-muted leading-relaxed">{t.tracker.hint}</p>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-ink">{t.tracker.historyTitle}</h2>

        {loading ? (
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface p-6 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            {t.tracker.loadingHistory}
          </div>
        ) : sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-center text-sm text-ink-muted">
            {t.tracker.noHistory}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex items-start justify-between gap-3 px-4 py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {session.courses?.name || t.tracker.generalStudy}
                    </span>
                    <span className="rounded-md bg-ok-bg px-2 py-0.5 text-xs font-medium text-ok-ink tabular-nums">
                      {formatDuration(session.duration_seconds, lang)}
                    </span>
                  </div>
                  {session.topics?.title && (
                    <p className="mt-0.5 text-sm text-accent">{session.topics.title}</p>
                  )}
                  {session.notes && (
                    <p className="mt-1 text-sm text-ink-muted">{session.notes}</p>
                  )}
                  <p className="mt-1 text-xs text-ink-muted tabular-nums">
                    {formatDateTime(session.finished_at, lang)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(session)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-bad-bg hover:text-bad-ink cursor-pointer"
                  aria-label={t.common.delete}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={finishModalOpen}
        onClose={() => setFinishModalOpen(false)}
        title={t.tracker.finishTitle}
        subtitle={
          pendingSession
            ? t.tracker.finishSubtitle(formatClockTimer(pendingSession.duration_seconds))
            : ''
        }
      >
        <form onSubmit={handleSaveSession} className="space-y-4">
          <div className="flex items-center gap-2.5 rounded-lg bg-ok-bg px-3.5 py-2.5 text-sm text-ok-ink">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{t.tracker.finishBanner}</span>
          </div>
          <div>
            <label htmlFor="st-notes" className="block text-sm font-medium text-ink mb-1">
              {t.tracker.notesLabel}
            </label>
            <textarea
              id="st-notes"
              rows={4}
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder={t.tracker.notesPlaceholder}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-bad-ink hover:bg-bad-bg cursor-pointer"
            >
              {t.tracker.discard}
            </button>
            <button
              type="submit"
              disabled={savingSession}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
            >
              {savingSession && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.tracker.saveSession}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteSession}
        loading={deleting}
        title={t.tracker.deleteTitle}
        message={t.tracker.deleteMsg}
      />
    </div>
  )
}

export default StudyTrackerPage
