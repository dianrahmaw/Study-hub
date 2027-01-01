import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ListTodo,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  TrendingUp,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import {
  fetchAllTopics,
  fetchCourses,
  fetchProfile,
  fetchStudySessions,
  fetchTasks,
} from '../lib/api'
import {
  calculateTopicStats,
  formatDateTime,
  formatDuration,
  formatLongDate,
  formatShortDate,
  getDeadlineInfo,
  getGreetingByHour,
} from '../lib/formatters'
import { mergeRowByUpdatedAt, removeRowById } from '../lib/realtime'
import { DeadlineBadge, TaskPriorityBadge, TaskStatusBadge } from '../components/Badges'

export function DashboardPage({ navigate }) {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [profile, setProfile] = useState(null)
  const [courses, setCourses] = useState([])
  const [topics, setTopics] = useState([])
  const [tasks, setTasks] = useState([])
  const [sessions, setSessions] = useState([])

  const userId = user?.id

  const loadDashboard = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setError('')
    try {
      const [profileData, coursesData, topicsData, tasksData, sessionsData] =
        await Promise.all([
          fetchProfile(userId),
          fetchCourses(),
          fetchAllTopics(),
          fetchTasks(),
          fetchStudySessions(50),
        ])
      setProfile(profileData)
      setCourses(coursesData)
      setTopics(topicsData)
      setTasks(tasksData)
      setSessions(sessionsData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data dashboard.')
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false
    Promise.all([
      fetchProfile(userId),
      fetchCourses(),
      fetchAllTopics(),
      fetchTasks(),
      fetchStudySessions(50),
    ])
      .then(([profileData, coursesData, topicsData, tasksData, sessionsData]) => {
        if (cancelled) return
        setProfile(profileData)
        setCourses(coursesData)
        setTopics(topicsData)
        setTasks(tasksData)
        setSessions(sessionsData)
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Gagal memuat data dashboard.')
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
      const [profileData, coursesData, topicsData, tasksData, sessionsData] =
        await Promise.all([
          fetchProfile(userId),
          fetchCourses(),
          fetchAllTopics(),
          fetchTasks(),
          fetchStudySessions(50),
        ])
      setProfile(profileData)
      setCourses(coursesData)
      setTopics(topicsData)
      setTasks(tasksData)
      setSessions(sessionsData)
    } catch {
      // Keep current state; SyncIndicator surfaces connectivity issues
    }
  }, [userId])

  useRealtimeSync(
    'dashboard',
    ['profiles', 'courses', 'topics', 'tasks', 'study_sessions'],
    {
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
        // profiles, tasks, and study_sessions include joined labels; refresh cleanly
        silentRefresh()
      },
      onRefetch: silentRefresh,
    },
  )

  const overallStats = useMemo(() => calculateTopicStats(topics), [topics])

  const activeTasksCount = useMemo(
    () => tasks.filter((t) => t.status !== 'completed').length,
    [tasks],
  )

  const totalStudySeconds = useMemo(
    () => sessions.reduce((sum, s) => sum + Number(s.duration_seconds ?? 0), 0),
    [sessions],
  )

  const courseProgressList = useMemo(() => {
    const topicsByCourse = new Map()
    for (const topic of topics) {
      const list = topicsByCourse.get(topic.course_id) ?? []
      list.push(topic)
      topicsByCourse.set(topic.course_id, list)
    }
    return courses.map((course) => ({
      ...course,
      stats: calculateTopicStats(topicsByCourse.get(course.id) ?? []),
    }))
  }, [courses, topics])

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'completed')
      .map((t) => ({ ...t, deadlineInfo: getDeadlineInfo(t.deadline, t.status) }))
      .sort((a, b) => {
        if (!a.deadline && !b.deadline) return 0
        if (!a.deadline) return 1
        if (!b.deadline) return -1
        return a.deadline.localeCompare(b.deadline)
      })
      .slice(0, 5)
  }, [tasks])

  const recentActivities = useMemo(() => sessions.slice(0, 5), [sessions])

  const displayName =
    profile?.full_name?.trim() || user?.email?.split('@')[0] || 'Mahasiswa'

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[#8C7A6B]">
              {formatLongDate()}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#3B2F2F]">
              {getGreetingByHour()}, {displayName}
            </h1>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="self-start inline-flex items-center gap-2 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-3.5 py-2 text-xs font-medium text-[#3B2F2F] hover:border-[#7A5C46] disabled:opacity-60 transition cursor-pointer sm:self-center"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7A5C46]" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-[#7A5C46]" />
            )}
            Muat Ulang
          </button>
        </div>

        {/* Quick Actions */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <QuickActionButton
            icon={Plus}
            label="Add Task"
            onClick={() => navigate('/tasks?new=1')}
            primary
          />
          <QuickActionButton
            icon={Play}
            label="Start Study Session"
            onClick={() => navigate('/tracker')}
          />
          <QuickActionButton
            icon={CalendarPlus}
            label="Add Calendar Event"
            onClick={() => navigate('/calendar')}
          />
          <QuickActionButton
            icon={BookOpen}
            label="Open Courses"
            onClick={() => navigate('/courses')}
          />
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#F5E1DA] px-4 py-3 text-sm text-[#8A422D]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Summary Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <SummaryCard
          icon={TrendingUp}
          label="Learning Progress"
          value={loading ? '—' : `${overallStats.percentage}%`}
          subtext={loading ? 'Memuat...' : 'Materi berstatus Understood'}
          tint="bg-[#E3EDE4] text-[#2F5E38]"
        />
        <SummaryCard
          icon={CheckCircle2}
          label="Topics Completed"
          value={loading ? '—' : `${overallStats.completed}/${overallStats.total}`}
          subtext={loading ? 'Memuat...' : `${overallStats.inProgress} sedang dipelajari`}
          tint="bg-[#FAF8F5] text-[#7A5C46]"
        />
        <SummaryCard
          icon={ListTodo}
          label="Active Tasks"
          value={loading ? '—' : `${activeTasksCount}`}
          subtext={loading ? 'Memuat...' : `${tasks.length} total tugas`}
          tint="bg-[#F7ECD5] text-[#7A5A1E]"
        />
        <SummaryCard
          icon={Clock}
          label="Study Time"
          value={loading ? '—' : formatDuration(totalStudySeconds)}
          subtext={loading ? 'Memuat...' : `${sessions.length} sesi tercatat`}
          tint="bg-[#F5E1DA] text-[#8A422D]"
        />
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Course Progress Overview */}
        <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#3B2F2F]">Course Progress Overview</h2>
              <p className="text-xs text-[#8C7A6B]">
                Hanya topik berstatus Understood yang dihitung selesai
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/courses')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#7A5C46] hover:underline cursor-pointer shrink-0"
            >
              Kelola
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-[#8C7A6B]">
              <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
              Memuat progres mata kuliah...
            </div>
          ) : courseProgressList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#EAE3D9] bg-[#FAF8F5] p-6 text-center">
              <BookOpen className="mx-auto h-7 w-7 text-[#8C7A6B]" />
              <p className="mt-2 text-sm font-medium text-[#3B2F2F]">Belum ada mata kuliah</p>
              <p className="mt-1 text-xs text-[#8C7A6B]">
                Tambahkan mata kuliah atau muat 8 mata kuliah awal (21 SKS) di halaman My Courses.
              </p>
              <button
                type="button"
                onClick={() => navigate('/courses')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#7A5C46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#674C39] transition cursor-pointer"
              >
                Buka My Courses
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {courseProgressList.map((course) => (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => navigate(`/courses/${course.id}`)}
                  className="text-left rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/50 p-4 hover:border-[#D9C7B8] hover:bg-white transition cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-[#7A5C46]">
                        {course.code} • {course.credits} SKS
                      </span>
                      <h3 className="mt-0.5 truncate text-sm font-semibold text-[#3B2F2F]">
                        {course.name}
                      </h3>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-[#3B2F2F]">
                      {course.stats.percentage}%
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EAE3D9]">
                    <div
                      className="h-full rounded-full bg-[#7A5C46] transition-[width] duration-300"
                      style={{ width: `${course.stats.percentage}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-[#8C7A6B]">
                    {course.stats.completed} dari {course.stats.total} topik selesai
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Upcoming Deadlines & Recent Activities */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-semibold text-[#3B2F2F]">Upcoming Deadlines</h2>
              <button
                type="button"
                onClick={() => navigate('/tasks')}
                className="text-xs font-medium text-[#7A5C46] hover:underline cursor-pointer"
              >
                Lihat semua
              </button>
            </div>

            {loading ? (
              <div className="flex items-center gap-2 py-4 text-sm text-[#8C7A6B]">
                <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
                Memuat tugas...
              </div>
            ) : upcomingDeadlines.length === 0 ? (
              <p className="rounded-xl bg-[#FAF8F5] px-4 py-5 text-center text-xs text-[#8C7A6B]">
                Tidak ada tugas aktif saat ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {upcomingDeadlines.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => navigate('/tasks')}
                    className="w-full text-left rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/50 p-3 hover:border-[#D9C7B8] hover:bg-white transition cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-[#3B2F2F] leading-snug">
                        {task.title}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-[#8C7A6B]">
                      {task.courses?.name || 'Umum'} • {formatShortDate(task.deadline)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <DeadlineBadge info={task.deadlineInfo} />
                      <TaskPriorityBadge priority={task.priority} />
                      <TaskStatusBadge status={task.status} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-semibold text-[#3B2F2F]">Recent Activities</h2>
              <button
                type="button"
                onClick={() => navigate('/tracker')}
                className="text-xs font-medium text-[#7A5C46] hover:underline cursor-pointer"
              >
                Tracker
              </button>
            </div>

            {loading ? (
              <div className="flex items-center gap-2 py-4 text-sm text-[#8C7A6B]">
                <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
                Memuat aktivitas...
              </div>
            ) : recentActivities.length === 0 ? (
              <p className="rounded-xl bg-[#FAF8F5] px-4 py-5 text-center text-xs text-[#8C7A6B]">
                Belum ada sesi belajar tercatat. Study Tracker akan aktif penuh pada Phase 3.
              </p>
            ) : (
              <div className="space-y-2.5">
                {recentActivities.map((session) => (
                  <div
                    key={session.id}
                    className="rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-[#3B2F2F]">
                        {session.courses?.name || 'Belajar Umum'}
                      </p>
                      <span className="shrink-0 text-xs font-semibold text-[#7A5C46]">
                        {formatDuration(session.duration_seconds)}
                      </span>
                    </div>
                    {session.topics?.title && (
                      <p className="mt-0.5 truncate text-xs text-[#8C7A6B]">
                        {session.topics.title}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-[#8C7A6B]">
                      {formatDateTime(session.finished_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function SummaryCard({ icon, label, value, subtext, tint }) {
  const Icon = icon
  return (
    <div className="rounded-2xl border border-[#EAE3D9] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#8C7A6B]">{label}</p>
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tint}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-2.5 text-2xl font-bold text-[#3B2F2F]">{value}</p>
      <p className="mt-1 truncate text-[11px] text-[#8C7A6B]">{subtext}</p>
    </div>
  )
}

function QuickActionButton({ icon, label, onClick, primary = false }) {
  const Icon = icon
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
        primary
          ? 'bg-[#7A5C46] text-white hover:bg-[#674C39]'
          : 'border border-[#EAE3D9] bg-[#FAF8F5] text-[#3B2F2F] hover:border-[#D9C7B8] hover:bg-white'
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  )
}

export default DashboardPage
