import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, ChevronRight, Loader2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import {
  fetchAllTopics,
  fetchCourses,
  fetchSettings,
  fetchStudySessions,
} from '../lib/api'
import {
  calculateTopicStats,
  formatDuration,
  getTodayLocalDate,
  toLocalDateKey,
} from '../lib/formatters'

export function ProgressPage({ navigate }) {
  const { user } = useAuth()
  const { lang, t } = useLanguage()
  const userId = user?.id

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [courses, setCourses] = useState([])
  const [topics, setTopics] = useState([])
  const [sessions, setSessions] = useState([])
  const [dailyTargetMinutes, setDailyTargetMinutes] = useState(120)

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false

    Promise.all([
      fetchCourses(),
      fetchAllTopics(),
      fetchStudySessions(500),
      fetchSettings(userId),
    ])
      .then(([coursesData, topicsData, sessionsData, settingsData]) => {
        if (cancelled) return
        setCourses(coursesData)
        setTopics(topicsData)
        setSessions(sessionsData)
        if (settingsData?.daily_study_target) {
          setDailyTargetMinutes(settingsData.daily_study_target)
        }
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : t.progress.loadError)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [userId, t.progress.loadError])

  const silentRefresh = useCallback(async () => {
    if (!userId) return
    try {
      const [coursesData, topicsData, sessionsData, settingsData] = await Promise.all([
        fetchCourses(),
        fetchAllTopics(),
        fetchStudySessions(500),
        fetchSettings(userId),
      ])
      setCourses(coursesData)
      setTopics(topicsData)
      setSessions(sessionsData)
      if (settingsData?.daily_study_target) {
        setDailyTargetMinutes(settingsData.daily_study_target)
      }
    } catch {
      // Keep existing analytics until connection recovers
    }
  }, [userId])

  useRealtimeSync('progress', ['courses', 'topics', 'study_sessions', 'settings'], {
    onEvent: () => {
      silentRefresh()
    },
    onRefetch: silentRefresh,
  })

  const overallStats = useMemo(() => calculateTopicStats(topics), [topics])

  const courseAnalytics = useMemo(() => {
    const topicsByCourse = new Map()
    for (const topic of topics) {
      const list = topicsByCourse.get(topic.course_id) ?? []
      list.push(topic)
      topicsByCourse.set(topic.course_id, list)
    }

    const durationByCourse = new Map()
    for (const session of sessions) {
      if (!session.course_id) continue
      durationByCourse.set(
        session.course_id,
        (durationByCourse.get(session.course_id) ?? 0) + Number(session.duration_seconds ?? 0),
      )
    }

    return courses.map((course) => ({
      ...course,
      stats: calculateTopicStats(topicsByCourse.get(course.id) ?? []),
      studySeconds: durationByCourse.get(course.id) ?? 0,
    }))
  }, [courses, topics, sessions])

  const studyStats = useMemo(() => {
    const totalSeconds = sessions.reduce((sum, s) => sum + Number(s.duration_seconds ?? 0), 0)
    const count = sessions.length
    const avgSeconds = count === 0 ? 0 : Math.round(totalSeconds / count)
    const todayKey = toLocalDateKey(getTodayLocalDate())
    const todaySeconds = sessions.reduce((sum, s) => {
      if (!s.finished_at) return sum
      const sessionKey = toLocalDateKey(new Date(s.finished_at))
      return sessionKey === todayKey ? sum + Number(s.duration_seconds ?? 0) : sum
    }, 0)

    return {
      totalSeconds,
      count,
      avgSeconds,
      todaySeconds,
      todayMinutes: Math.round(todaySeconds / 60),
    }
  }, [sessions])

  const weeklyActivity = useMemo(() => {
    const today = getTodayLocalDate()
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - i))
      return {
        date,
        key: toLocalDateKey(date),
        label: new Intl.DateTimeFormat(t.locale, { weekday: 'short' }).format(date),
        seconds: 0,
      }
    })

    const map = new Map(days.map((d) => [d.key, d]))
    for (const session of sessions) {
      if (!session.finished_at) continue
      const key = toLocalDateKey(new Date(session.finished_at))
      const bucket = map.get(key)
      if (bucket) {
        bucket.seconds += Number(session.duration_seconds ?? 0)
      }
    }

    const maxMinutes = Math.max(
      dailyTargetMinutes,
      ...days.map((d) => Math.round(d.seconds / 60)),
      30,
    )

    return days.map((d) => {
      const minutes = Math.round(d.seconds / 60)
      return {
        ...d,
        minutes,
        heightPercent: minutes === 0 ? 0 : Math.max(6, Math.round((minutes / maxMinutes) * 100)),
      }
    })
  }, [sessions, dailyTargetMinutes, t.locale])

  const dailyGoalPercent = Math.min(
    100,
    Math.round((studyStats.todayMinutes / Math.max(1, dailyTargetMinutes)) * 100),
  )

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.progress.title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t.progress.subtitle}</p>
      </header>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-bad-line bg-bad-bg px-4 py-3 text-sm text-bad-ink">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface p-6 text-sm text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          {t.progress.loading}
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
              <MetricCell
                label={t.progress.topicsCompleted}
                value={`${overallStats.percentage}%`}
                detail={t.progress.ofTopics(overallStats.completed, overallStats.total)}
                valueClass="text-accent"
              />
              <MetricCell
                label={t.progress.totalTime}
                value={formatDuration(studyStats.totalSeconds, lang)}
                detail={t.progress.sessionsCount(studyStats.count)}
              />
              <MetricCell
                label={t.progress.avgSession}
                value={formatDuration(studyStats.avgSeconds, lang)}
                detail={t.progress.perSession}
              />
              <MetricCell
                label={t.progress.today}
                value={`${studyStats.todayMinutes}m`}
                detail={t.progress.ofGoal(dailyGoalPercent, dailyTargetMinutes)}
              />
            </div>

            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line">
              <MetricCell label={t.progress.understood} value={overallStats.completed} valueClass="text-ok-ink" />
              <MetricCell label={t.progress.inProgress} value={overallStats.inProgress} valueClass="text-warn-ink" />
              <MetricCell label={t.progress.needsReview} value={overallStats.needsReview} valueClass="text-bad-ink" />
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-line bg-surface p-5">
              <h2 className="text-base font-semibold text-ink">{t.progress.weeklyTitle}</h2>
              <p className="mt-0.5 text-xs text-ink-muted">{t.progress.weeklySub}</p>

              <div className="grid grid-cols-7 gap-2 items-end h-44 pt-6">
                {weeklyActivity.map((day) => (
                  <div key={day.key} className="flex h-full flex-col items-center justify-end gap-2">
                    <span className="text-xs font-medium text-ink-muted tabular-nums">
                      {day.minutes > 0 ? `${day.minutes}m` : '0'}
                    </span>
                    <div className="relative flex w-full flex-1 items-end justify-center rounded-md bg-surface-subtle overflow-hidden">
                      <div
                        className="w-full rounded-t-md bg-accent transition-[height] duration-300"
                        style={{ height: `${day.heightPercent}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-ink">{day.label}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-semibold text-ink">{t.progress.byCourse}</h2>

              <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
                {courseAnalytics.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-ink-muted">
                    {t.progress.noCourses}
                  </p>
                ) : (
                  courseAnalytics.map((course) => (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => navigate(`/courses/${course.id}`)}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-surface-subtle/50 transition cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-medium text-ink">
                            {course.name}
                          </span>
                          <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                            {course.stats.percentage}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                          <div
                            className="h-full rounded-full bg-accent transition-[width] duration-300"
                            style={{ width: `${course.stats.percentage}%` }}
                          />
                        </div>
                        <p className="text-xs text-ink-muted tabular-nums">
                          {t.progress.topicsAndTime(
                            course.stats.completed,
                            course.stats.total,
                            formatDuration(course.studySeconds, lang),
                          )}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
                    </button>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

function MetricCell({ label, value, detail, valueClass = 'text-ink' }) {
  return (
    <div className="bg-surface p-4">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${valueClass}`}>{value}</p>
      {detail && <p className="mt-0.5 text-xs text-ink-muted tabular-nums">{detail}</p>}
    </div>
  )
}

export default ProgressPage
