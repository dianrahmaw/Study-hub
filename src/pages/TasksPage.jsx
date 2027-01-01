import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { useToast } from '../hooks/useToast'
import {
  createTask,
  deleteTask,
  fetchCourses,
  fetchTasks,
  updateTask,
} from '../lib/api'
import {
  TASK_CATEGORIES,
  TASK_FILTER_TABS,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../lib/constants'
import { formatShortDate, getDeadlineInfo } from '../lib/formatters'
import { mergeRowByUpdatedAt, removeRowById } from '../lib/realtime'
import {
  DeadlineBadge,
  TaskCategoryBadge,
  TaskPriorityBadge,
} from '../components/Badges'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'

const EMPTY_FORM = {
  title: '',
  description: '',
  course_id: '',
  category: 'assignment',
  priority: 'medium',
  status: 'todo',
  deadline: '',
}

const inputCls =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none transition'

export function TasksPage({ openNewOnMount = false }) {
  const { user } = useAuth()
  const { lang, t } = useLanguage()
  const toast = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tasks, setTasks] = useState([])
  const [courses, setCourses] = useState([])

  const [statusTab, setStatusTab] = useState('all')
  const [courseFilter, setCourseFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [modalOpen, setModalOpen] = useState(openNewOnMount)
  const [editingTask, setEditingTask] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchTasks(), fetchCourses()])
      .then(([tasksData, coursesData]) => {
        if (cancelled) return
        setTasks(tasksData)
        setCourses(coursesData)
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
      const [tasksData, coursesData] = await Promise.all([
        fetchTasks(),
        fetchCourses(),
      ])
      setTasks(tasksData)
      setCourses(coursesData)
    } catch {
      // Keep local state until back online
    }
  }, [])

  useRealtimeSync('tasks', ['tasks', 'courses'], {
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
      if (table === 'tasks') {
        if (payload.eventType === 'DELETE') {
          setTasks((prev) => removeRowById(prev, payload.old?.id))
        } else {
          silentRefresh()
        }
      }
    },
    onRefetch: silentRefresh,
  })

  const enrichedTasks = useMemo(
    () =>
      tasks.map((task) => ({
        ...task,
        deadlineInfo: getDeadlineInfo(task.deadline, task.status, lang),
      })),
    [tasks, lang],
  )

  const tabCounts = useMemo(
    () => ({
      all: enrichedTasks.length,
      todo: enrichedTasks.filter((task) => task.status === 'todo').length,
      in_progress: enrichedTasks.filter((task) => task.status === 'in_progress').length,
      completed: enrichedTasks.filter((task) => task.status === 'completed').length,
      overdue: enrichedTasks.filter((task) => task.deadlineInfo.isOverdue).length,
    }),
    [enrichedTasks],
  )

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return enrichedTasks.filter((task) => {
      if (statusTab === 'overdue' && !task.deadlineInfo.isOverdue) return false
      if (
        statusTab !== 'all' &&
        statusTab !== 'overdue' &&
        task.status !== statusTab
      ) {
        return false
      }
      if (courseFilter !== 'all' && task.course_id !== courseFilter) return false
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false
      if (categoryFilter !== 'all' && task.category !== categoryFilter) return false
      if (
        query &&
        !task.title.toLowerCase().includes(query) &&
        !(task.description ?? '').toLowerCase().includes(query) &&
        !(task.courses?.name ?? '').toLowerCase().includes(query)
      ) {
        return false
      }
      return true
    })
  }, [
    enrichedTasks,
    statusTab,
    courseFilter,
    priorityFilter,
    categoryFilter,
    searchQuery,
  ])

  function openCreate() {
    setEditingTask(null)
    setForm(EMPTY_FORM)
    setModalOpen(true)
  }

  function openEdit(task) {
    setEditingTask(task)
    setForm({
      title: task.title,
      description: task.description ?? '',
      course_id: task.course_id ?? '',
      category: task.category,
      priority: task.priority,
      status: task.status,
      deadline: task.deadline ? task.deadline.slice(0, 10) : '',
    })
    setModalOpen(true)
  }

  async function handleSaveTask(event) {
    event.preventDefault()
    if (!form.title.trim()) {
      toast.error(t.tasks.titleRequired)
      return
    }
    setSaving(true)
    try {
      if (editingTask) {
        const updated = await updateTask(editingTask.id, form)
        setTasks((prev) =>
          prev
            .map((item) => (item.id === updated.id ? updated : item))
            .sort((a, b) => {
              if (!a.deadline && !b.deadline) return 0
              if (!a.deadline) return 1
              if (!b.deadline) return -1
              return a.deadline.localeCompare(b.deadline)
            }),
        )
        toast.success(t.tasks.savedEdit)
      } else {
        const created = await createTask(user.id, form)
        setTasks((prev) =>
          [created, ...prev].sort((a, b) => {
            if (!a.deadline && !b.deadline) return 0
            if (!a.deadline) return 1
            if (!b.deadline) return -1
            return a.deadline.localeCompare(b.deadline)
          }),
        )
        toast.success(t.tasks.savedNew)
      }
      setModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.tasks.saveError)
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(task, nextStatus) {
    const previousStatus = task.status
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)),
    )
    try {
      const updated = await updateTask(task.id, { status: nextStatus })
      setTasks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
    } catch (err) {
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? { ...item, status: previousStatus } : item)),
      )
      toast.error(err instanceof Error ? err.message : t.tasks.statusError)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteTask(deleteTarget.id)
      setTasks((prev) => prev.filter((item) => item.id !== deleteTarget.id))
      toast.success(t.tasks.deleted)
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.tasks.deleteError)
    } finally {
      setDeleting(false)
    }
  }

  const statusSelectStyle = {
    completed: 'bg-ok-bg text-ok-ink border-ok-line',
    in_progress: 'bg-warn-bg text-warn-ink border-warn-line',
    todo: 'bg-surface-subtle text-ink border-line',
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.tasks.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t.tasks.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="self-start inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition cursor-pointer sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          {t.tasks.addTask}
        </button>
      </header>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-bad-line bg-bad-bg px-4 py-3 text-sm text-bad-ink">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <section className="space-y-3">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {TASK_FILTER_TABS.map((tab) => {
            const isActive = statusTab === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusTab(tab.value)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-accent text-accent-ink'
                    : 'border border-line bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                <span>{t.labels.taskTabs[tab.value] ?? tab.label}</span>
                <span
                  className={`text-xs tabular-nums ${
                    isActive ? 'text-accent-ink/80' : 'text-ink-muted'
                  }`}
                >
                  {tabCounts[tab.value] ?? 0}
                </span>
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.tasks.searchPlaceholder}
              className={`${inputCls} pl-9`}
            />
          </div>

          <select
            aria-label={t.tasks.allCourses}
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className={inputCls}
          >
            <option value="all">{t.tasks.allCourses}</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code} {course.name}
              </option>
            ))}
          </select>

          <select
            aria-label={t.tasks.allPriorities}
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className={inputCls}
          >
            <option value="all">{t.tasks.allPriorities}</option>
            {TASK_PRIORITIES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t.labels.taskPriorities[opt.value]}
              </option>
            ))}
          </select>

          <select
            aria-label={t.tasks.allCategories}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={inputCls}
          >
            <option value="all">{t.tasks.allCategories}</option>
            {TASK_CATEGORIES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t.labels.taskCategories[opt.value]}
              </option>
            ))}
          </select>
        </div>
      </section>

      {loading ? (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface p-6 text-sm text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          {t.tasks.loading}
        </div>
      ) : filteredTasks.length === 0 ? (
        <section className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">
            {tasks.length === 0 ? t.tasks.emptyTitle : t.tasks.noMatchTitle}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {tasks.length === 0 ? t.tasks.emptySubtitle : t.tasks.noMatchSubtitle}
          </p>
          {tasks.length === 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {t.tasks.addTask}
            </button>
          )}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
          {filteredTasks.map((task) => {
            const isCompleted = task.status === 'completed'
            return (
              <article
                key={task.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusChange(task, isCompleted ? 'todo' : 'completed')
                    }
                    className="mt-0.5 shrink-0 cursor-pointer"
                    aria-label={isCompleted ? t.tasks.markUndone : t.tasks.markDone}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5 text-ok-ink" />
                    ) : (
                      <Circle className="h-5 w-5 text-line hover:text-accent transition" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <h2
                      className={`text-sm font-semibold leading-snug ${
                        isCompleted ? 'line-through text-ink-muted' : 'text-ink'
                      }`}
                    >
                      {task.title}
                    </h2>
                    {task.description && (
                      <p className="mt-1 text-sm text-ink-muted leading-relaxed">
                        {task.description}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {task.courses?.name && (
                        <span className="inline-flex items-center rounded-md border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-ink">
                          {task.courses.code}
                        </span>
                      )}
                      <TaskCategoryBadge category={task.category} />
                      <TaskPriorityBadge priority={task.priority} />
                      <DeadlineBadge info={task.deadlineInfo} />
                      {task.deadline && (
                        <span className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatShortDate(task.deadline, lang)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                  <select
                    aria-label={`${t.tasks.fieldStatus} ${task.title}`}
                    value={task.status}
                    onChange={(e) => handleStatusChange(task, e.target.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none cursor-pointer ${
                      statusSelectStyle[task.status] ?? statusSelectStyle.todo
                    }`}
                  >
                    {TASK_STATUSES.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-surface text-ink">
                        {t.labels.taskStatuses[opt.value]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                    aria-label={`${t.common.edit} ${task.title}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-bad-bg hover:text-bad-ink cursor-pointer"
                    aria-label={`${t.common.delete} ${task.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            )
          })}
        </section>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? t.tasks.editTask : t.tasks.addTask}
        subtitle={t.tasks.modalSubtitle}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="block text-sm font-medium text-ink mb-1">
              {t.tasks.fieldTitle}
            </label>
            <input
              id="task-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder={t.tasks.titlePlaceholder}
              className={inputCls}
              required
            />
          </div>

          <div>
            <label htmlFor="task-desc" className="block text-sm font-medium text-ink mb-1">
              {t.tasks.fieldNotes}
            </label>
            <textarea
              id="task-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder={t.tasks.notesPlaceholder}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="task-course" className="block text-sm font-medium text-ink mb-1">
                {t.tasks.fieldCourse}
              </label>
              <select
                id="task-course"
                value={form.course_id}
                onChange={(e) => setForm((f) => ({ ...f, course_id: e.target.value }))}
                className={inputCls}
              >
                <option value="">{t.tasks.generalCourse}</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.code} {course.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-deadline" className="block text-sm font-medium text-ink mb-1">
                {t.tasks.fieldDeadline}
              </label>
              <input
                id="task-deadline"
                type="date"
                value={form.deadline}
                onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="task-category" className="block text-sm font-medium text-ink mb-1">
                {t.tasks.fieldCategory}
              </label>
              <select
                id="task-category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className={inputCls}
              >
                {TASK_CATEGORIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t.labels.taskCategories[opt.value]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-sm font-medium text-ink mb-1">
                {t.tasks.fieldPriority}
              </label>
              <select
                id="task-priority"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                className={inputCls}
              >
                {TASK_PRIORITIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t.labels.taskPriorities[opt.value]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-status" className="block text-sm font-medium text-ink mb-1">
                {t.tasks.fieldStatus}
              </label>
              <select
                id="task-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className={inputCls}
              >
                {TASK_STATUSES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t.labels.taskStatuses[opt.value]}
                  </option>
                ))}
              </select>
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
        title={t.tasks.deleteTitle}
        message={t.tasks.deleteMsg(deleteTarget?.title ?? '')}
      />
    </div>
  )
}

export default TasksPage
