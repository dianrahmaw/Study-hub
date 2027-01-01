import { useCallback, useEffect, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  Clock,
  Languages,
  Plus,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { fetchAllTopics, fetchCourses, fetchTasks } from '../lib/api'
import { formatLongDate, getDeadlineInfo, getGreetingByHour } from '../lib/formatters'
import { DeadlineBadge } from '../components/Badges'

const SHORTCUTS = [
  { key: 'tasks', icon: CheckSquare, path: '/tasks' },
  { key: 'tracker', icon: Clock, path: '/tracker' },
  { key: 'calendar', icon: CalendarDays, path: '/calendar' },
  { key: 'english', icon: Languages, path: '/english' },
  { key: 'progress', icon: BarChart3, path: '/progress' },
]

const load = () => Promise.all([fetchCourses(), fetchAllTopics(), fetchTasks()])

export default function DashboardPage({ navigate }) {
  const { user } = useAuth()
  const { lang, t } = useLanguage()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const refresh = useCallback(() => {
    load()
      .then((result) => {
        setData(result)
        setError('')
      })
      .catch((err) => setError(err.message || t.dashboard.loadError))
  }, [t.dashboard.loadError])

  useEffect(() => {
    refresh()
  }, [refresh])

  useRealtimeSync('dashboard', ['courses', 'topics', 'tasks'], {
    onEvent: refresh,
    onRefetch: refresh,
  })

  if (!data) {
    return (
      <div className="rounded-xl border border-line bg-surface p-6 text-sm text-ink-muted">
        <p>{error || t.dashboard.loading}</p>
        {error && (
          <button
            type="button"
            className="mt-3 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer"
            onClick={refresh}
          >
            {t.common.tryAgain}
          </button>
        )}
      </div>
    )
  }

  const [courses, topics, tasks] = data
  const done = topics.filter((topic) => topic.status === 'understood').length
  const percent = topics.length ? Math.round((done / topics.length) * 100) : 0
  const next =
    topics.find((topic) => topic.level === 'fundamental' && topic.status !== 'understood') ??
    topics.find((topic) => topic.status !== 'understood')

  const openTasks = tasks
    .filter((task) => task.status !== 'completed')
    .map((task) => ({ ...task, info: getDeadlineInfo(task.deadline, task.status, lang) }))
    .sort((a, b) => {
      if (!a.deadline && !b.deadline) return 0
      if (!a.deadline) return 1
      if (!b.deadline) return -1
      return a.deadline.localeCompare(b.deadline)
    })

  const dueSoonCount = openTasks.filter(
    (task) => task.info.isOverdue || task.info.key === 'today',
  ).length
  const firstName = user?.user_metadata?.full_name?.split(' ')[0]

  return (
    <div className="space-y-7">
      <header className="space-y-1">
        <p className="text-sm text-ink-muted">{formatLongDate(new Date(), lang)}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">
          {getGreetingByHour(new Date(), lang)}
          {firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="text-sm text-ink-muted max-w-[60ch]">
          {dueSoonCount > 0 ? t.dashboard.urgent(dueSoonCount) : t.dashboard.noUrgent}
        </p>
      </header>

      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-base font-semibold text-ink">
                {t.dashboard.semesterProgress}
              </h2>
              <span className="text-xl font-semibold text-accent tabular-nums">
                {percent}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="text-sm text-ink-muted">
              <span className="tabular-nums font-medium text-ink">
                {t.dashboard.topicsUnderstood(done, topics.length)}
              </span>
              {next ? `, ${t.dashboard.nextUp(next.title)}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate(next ? `/courses/${next.course_id}` : '/courses')}
            className="w-full sm:w-auto shrink-0 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition cursor-pointer"
          >
            {courses.length ? t.dashboard.continueStudy : t.dashboard.addCourse}
          </button>
        </div>
      </section>

      <section aria-label="Quick links" className="grid grid-cols-5 gap-2 sm:flex sm:flex-wrap">
        {SHORTCUTS.map(({ key, icon: Icon, path }) => (
          <button
            key={key}
            type="button"
            onClick={() => navigate(path)}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-line bg-surface px-2 sm:px-3.5 py-2.5 sm:py-2 text-xs sm:text-sm font-medium text-ink hover:bg-surface-subtle transition cursor-pointer"
          >
            <Icon className="h-4 w-4 text-accent shrink-0" strokeWidth={1.9} />
            <span className="truncate max-w-full">{t.nav[key]}</span>
          </button>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">{t.dashboard.upcomingTasks}</h2>
            <button
              type="button"
              onClick={() => navigate('/tasks')}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              {t.common.viewAll}
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
            {openTasks.slice(0, 5).map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => navigate('/tasks')}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-surface-subtle/60 transition cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{task.title}</p>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">
                    {task.courses?.name || t.dashboard.general}
                  </p>
                </div>
                <DeadlineBadge info={task.info} />
              </button>
            ))}
            {openTasks.length === 0 && (
              <div className="px-4 py-8 text-center">
                <p className="text-sm text-ink-muted">{t.dashboard.noOpenTasks}</p>
                <button
                  type="button"
                  onClick={() => navigate('/tasks?new=1')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-xs font-semibold text-accent hover:bg-accent-soft transition cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.dashboard.addTask}
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">{t.dashboard.courses}</h2>
            <button
              type="button"
              onClick={() => navigate('/courses')}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              {t.common.manage}
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
            {courses.map((course) => {
              const list = topics.filter((topic) => topic.course_id === course.id)
              const completed = list.filter((topic) => topic.status === 'understood').length
              const value = list.length ? Math.round((completed / list.length) * 100) : 0
              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => navigate(`/courses/${course.id}`)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-surface-subtle/60 transition cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium text-ink">
                        {course.name}
                      </span>
                      <span className="shrink-0 text-xs font-medium text-ink-muted tabular-nums">
                        {value}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${value}%` }}
                      />
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
                </button>
              )
            })}
            {courses.length === 0 && (
              <div className="px-4 py-8 text-center">
                <BookOpen className="mx-auto h-5 w-5 text-ink-muted" />
                <p className="mt-2 text-sm text-ink-muted">{t.dashboard.noCourses}</p>
                <button
                  type="button"
                  onClick={() => navigate('/courses')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-xs font-semibold text-accent hover:bg-accent-soft transition cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.dashboard.openCourses}
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
