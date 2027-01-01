import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Loader2,
  Target,
  TrendingUp,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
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
        setError(err instanceof Error ? err.message : 'Gagal memuat analitik pembelajaran.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [userId])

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
        label: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(date),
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
  }, [sessions, dailyTargetMinutes])

  const dailyGoalPercent = Math.min(
    100,
    Math.round((studyStats.todayMinutes / Math.max(1, dailyTargetMinutes)) * 100),
  )

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-[#3B2F2F]">My Progress</h1>
        <p className="mt-1 text-sm text-[#8C7A6B]">
          Analitik pembelajaran berdasarkan data aktual topik dan sesi belajar di Supabase.
        </p>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#F5E1DA] px-4 py-3 text-sm text-[#8A422D]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#EAE3D9] bg-white p-8 text-sm text-[#8C7A6B]">
          <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
          Memuat statistik pembelajaran...
        </div>
      ) : (
        <>
          {/* Overall Topic Progress */}
          <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-4 w-4 text-[#7A5C46]" />
              <h2 className="text-base font-semibold text-[#3B2F2F]">Overall Progress</h2>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <MetricBox label="Total Topics" value={overallStats.total} tone="bg-[#FAF8F5] text-[#3B2F2F]" />
              <MetricBox label="Completed" value={overallStats.completed} tone="bg-[#E3EDE4] text-[#2F5E38]" />
              <MetricBox label="In Progress" value={overallStats.inProgress} tone="bg-[#F7ECD5] text-[#7A5A1E]" />
              <MetricBox label="Needs Review" value={overallStats.needsReview} tone="bg-[#F5E1DA] text-[#8A422D]" />
              <MetricBox label="Overall %" value={`${overallStats.percentage}%`} tone="bg-[#FAF8F5] text-[#7A5C46]" />
            </div>

            <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[#EAE3D9]">
              <div
                className="h-full rounded-full bg-[#7A5C46] transition-[width] duration-300"
                style={{ width: `${overallStats.percentage}%` }}
              />
            </div>

            <p className="mt-2.5 text-xs text-[#8C7A6B]">
              Pemahaman akademik tidak dinaikkan otomatis dari jumlah sesi belajar — hanya topik
              yang Anda tandai <strong className="text-[#3B2F2F]">Understood</strong> yang dihitung selesai.
            </p>
          </section>

          {/* Study Statistics */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StatCard
              icon={Clock}
              label="Total Study Time"
              value={formatDuration(studyStats.totalSeconds)}
              subtext="Akumulasi seluruh sesi"
            />
            <StatCard
              icon={CheckCircle2}
              label="Total Sessions"
              value={`${studyStats.count}`}
              subtext="Sesi selesai tercatat"
            />
            <StatCard
              icon={BarChart3}
              label="Average Session"
              value={formatDuration(studyStats.avgSeconds)}
              subtext="Rata-rata per sesi"
            />
            <StatCard
              icon={Target}
              label="Today's Activity"
              value={`${studyStats.todayMinutes}m`}
              subtext={`${dailyGoalPercent}% dari target ${dailyTargetMinutes}m`}
            />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Weekly Activity 7 Days */}
            <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#3B2F2F]">
                  Weekly Activity (7 Hari Terakhir)
                </h2>
                <p className="text-xs text-[#8C7A6B]">
                  Menit belajar aktual per hari berdasarkan riwayat Study Tracker
                </p>
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-48 pt-6">
                {weeklyActivity.map((day) => (
                  <div key={day.key} className="flex h-full flex-col items-center justify-end gap-2">
                    <span className="text-[10px] font-semibold text-[#8C7A6B]">
                      {day.minutes > 0 ? `${day.minutes}m` : '0'}
                    </span>
                    <div className="relative flex w-full flex-1 items-end justify-center rounded-xl bg-[#FAF8F5] overflow-hidden">
                      <div
                        className="w-full rounded-t-xl bg-[#7A5C46] transition-[height] duration-300"
                        style={{ height: `${day.heightPercent}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-[#3B2F2F]">{day.label}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Course Analytics */}
            <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#3B2F2F]">Course Analytics</h2>
                  <p className="text-xs text-[#8C7A6B]">Perbandingan progres seluruh mata kuliah</p>
                </div>
                <BookOpen className="h-4 w-4 text-[#7A5C46]" />
              </div>

              {courseAnalytics.length === 0 ? (
                <p className="rounded-xl bg-[#FAF8F5] px-4 py-8 text-center text-xs text-[#8C7A6B]">
                  Belum ada mata kuliah. Tambahkan mata kuliah di halaman My Courses.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {courseAnalytics.map((course) => (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => navigate(`/courses/${course.id}`)}
                      className="w-full text-left group cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1">
                        <span className="truncate font-semibold text-[#3B2F2F] group-hover:text-[#7A5C46]">
                          {course.code} • {course.name}
                        </span>
                        <span className="shrink-0 text-[#8C7A6B]">
                          {course.stats.completed}/{course.stats.total} ({course.stats.percentage}%) •{' '}
                          {formatDuration(course.studySeconds)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAE3D9]">
                        <div
                          className="h-full rounded-full bg-[#7A5C46] transition-[width] duration-300"
                          style={{ width: `${course.stats.percentage}%` }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}

function MetricBox({ label, value, tone }) {
  return (
    <div className={`rounded-xl border border-[#EAE3D9] p-3.5 ${tone}`}>
      <p className="text-[11px] font-medium opacity-80">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  )
}

function StatCard({ icon, label, value, subtext }) {
  const Icon = icon
  return (
    <div className="rounded-2xl border border-[#EAE3D9] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#8C7A6B]">{label}</p>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F5] text-[#7A5C46]">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-2.5 text-2xl font-bold text-[#3B2F2F]">{value}</p>
      <p className="mt-1 truncate text-[11px] text-[#8C7A6B]">{subtext}</p>
    </div>
  )
}

export default ProgressPage
