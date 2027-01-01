import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  BookOpen,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { useToast } from '../hooks/useToast'
import {
  createCourse,
  deleteCourse,
  fetchAllTopics,
  fetchCourses,
  seedStarterCoursesForUser,
  updateCourse,
} from '../lib/api'
import { calculateTopicStats } from '../lib/formatters'
import { mergeRowByUpdatedAt, removeRowById } from '../lib/realtime'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'

const EMPTY_FORM = { code: '', name: '', credits: 3, sort_order: 1 }

const inputCls =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none transition'

export function CoursesPage({ navigate }) {
  const { user } = useAuth()
  const { t } = useLanguage()
  const toast = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [courses, setCourses] = useState([])
  const [topics, setTopics] = useState([])

  const [modalOpen, setModalOpen] = useState(false)
  const [editingCourse, setEditingCourse] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [seeding, setSeeding] = useState(false)

  const reloadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [coursesData, topicsData] = await Promise.all([
        fetchCourses(),
        fetchAllTopics(),
      ])
      setCourses(coursesData)
      setTopics(topicsData)
    } catch (err) {
      setError(err instanceof Error ? err.message : t.dashboard.loadError)
    } finally {
      setLoading(false)
    }
  }, [t.dashboard.loadError])

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchCourses(), fetchAllTopics()])
      .then(([coursesData, topicsData]) => {
        if (cancelled) return
        setCourses(coursesData)
        setTopics(topicsData)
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
      const [coursesData, topicsData] = await Promise.all([
        fetchCourses(),
        fetchAllTopics(),
      ])
      setCourses(coursesData)
      setTopics(topicsData)
    } catch {
      // Keep existing state until online
    }
  }, [])

  useRealtimeSync('courses', ['courses', 'topics'], {
    onEvent: (table, payload) => {
      if (table === 'courses') {
        if (payload.eventType === 'DELETE') {
          setCourses((prev) => removeRowById(prev, payload.old?.id))
        } else {
          setCourses((prev) =>
            mergeRowByUpdatedAt(prev, payload.new, (a, b) => a.sort_order - b.sort_order),
          )
        }
      } else if (table === 'topics') {
        if (payload.eventType === 'DELETE') {
          setTopics((prev) => removeRowById(prev, payload.old?.id))
        } else {
          setTopics((prev) =>
            mergeRowByUpdatedAt(prev, payload.new, (a, b) => a.sort_order - b.sort_order),
          )
        }
      }
    },
    onRefetch: silentRefresh,
  })

  const courseStatsMap = useMemo(() => {
    const grouped = new Map()
    for (const topic of topics) {
      const list = grouped.get(topic.course_id) ?? []
      list.push(topic)
      grouped.set(topic.course_id, list)
    }
    const result = new Map()
    for (const course of courses) {
      result.set(course.id, calculateTopicStats(grouped.get(course.id) ?? []))
    }
    return result
  }, [courses, topics])

  const totalCredits = useMemo(
    () => courses.reduce((sum, c) => sum + Number(c.credits ?? 0), 0),
    [courses],
  )

  function openCreate() {
    setEditingCourse(null)
    setForm({ code: '', name: '', credits: 3, sort_order: courses.length + 1 })
    setModalOpen(true)
  }

  function openEdit(course) {
    setEditingCourse(course)
    setForm({
      code: course.code,
      name: course.name,
      credits: course.credits,
      sort_order: course.sort_order ?? 0,
    })
    setModalOpen(true)
  }

  async function handleSaveCourse(event) {
    event.preventDefault()
    if (!form.code.trim() || !form.name.trim()) {
      toast.error(t.courses.requiredError)
      return
    }
    setSaving(true)
    try {
      if (editingCourse) {
        const updated = await updateCourse(editingCourse.id, form)
        setCourses((prev) =>
          prev
            .map((c) => (c.id === updated.id ? updated : c))
            .sort((a, b) => a.sort_order - b.sort_order),
        )
        toast.success(t.courses.savedEdit)
      } else {
        const created = await createCourse(user.id, form)
        setCourses((prev) =>
          [...prev, created].sort((a, b) => a.sort_order - b.sort_order),
        )
        toast.success(t.courses.savedNew)
      }
      setModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.courses.saveError)
    } finally {
      setSaving(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteCourse(deleteTarget.id)
      setCourses((prev) => prev.filter((c) => c.id !== deleteTarget.id))
      setTopics((prev) => prev.filter((topic) => topic.course_id !== deleteTarget.id))
      toast.success(t.courses.deleted(deleteTarget.code))
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.courses.deleteError)
    } finally {
      setDeleting(false)
    }
  }

  async function handleSeedStarter() {
    if (!user?.id) return
    setSeeding(true)
    try {
      await seedStarterCoursesForUser(user.id)
      await reloadData()
      toast.success(t.courses.starterLoaded)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.courses.starterError)
    } finally {
      setSeeding(false)
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.courses.title}</h1>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">
            {t.courses.subtitle(courses.length, totalCredits)}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="self-start inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition cursor-pointer sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          {t.courses.addCourse}
        </button>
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
          {t.courses.loading}
        </div>
      ) : courses.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <BookOpen className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-ink">{t.courses.emptyTitle}</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">
            {t.courses.emptySubtitle}
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={handleSeedStarter}
              disabled={seeding}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 transition cursor-pointer"
            >
              {seeding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {t.courses.loadStarter}
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-subtle transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {t.courses.addManually}
            </button>
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
          {courses.map((course) => {
            const stats = courseStatsMap.get(course.id) ?? {
              total: 0,
              completed: 0,
              inProgress: 0,
              needsReview: 0,
              percentage: 0,
            }
            return (
              <article
                key={course.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-surface-subtle/40 transition"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/courses/${course.id}`)}
                  className="min-w-0 flex-1 text-left cursor-pointer space-y-2"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <h2 className="text-[15px] font-semibold text-ink">{course.name}</h2>
                    <span className="text-xs text-ink-muted tabular-nums">
                      {course.code}, {t.courses.credits(course.credits)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 max-w-md">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-300"
                        style={{ width: `${stats.percentage}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-xs font-medium text-ink-muted tabular-nums">
                      {stats.completed}/{stats.total} ({stats.percentage}%)
                    </span>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(course)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink transition cursor-pointer"
                    aria-label={`${t.common.edit} ${course.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(course)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-bad-bg hover:text-bad-ink transition cursor-pointer"
                    aria-label={`${t.common.delete} ${course.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/courses/${course.id}`)}
                    className="ml-1 inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent-soft transition cursor-pointer"
                  >
                    {t.common.open}
                    <ChevronRight className="h-3.5 w-3.5" />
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
        title={editingCourse ? t.courses.editCourse : t.courses.addCourse}
        subtitle={t.courses.modalSubtitle}
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="course-code" className="block text-sm font-medium text-ink mb-1">
                {t.courses.fieldCode}
              </label>
              <input
                id="course-code"
                type="text"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="IF2401"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label htmlFor="course-credits" className="block text-sm font-medium text-ink mb-1">
                {t.courses.fieldCredits}
              </label>
              <input
                id="course-credits"
                type="number"
                min={1}
                max={10}
                value={form.credits}
                onChange={(e) => setForm((f) => ({ ...f, credits: e.target.value }))}
                className={inputCls}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="course-name" className="block text-sm font-medium text-ink mb-1">
              {t.courses.fieldName}
            </label>
            <input
              id="course-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Object-Oriented Programming"
              className={inputCls}
              required
            />
          </div>

          <div>
            <label htmlFor="course-order" className="block text-sm font-medium text-ink mb-1">
              {t.courses.fieldOrder}
            </label>
            <input
              id="course-order"
              type="number"
              min={0}
              value={form.sort_order}
              onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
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
        title={t.courses.deleteTitle}
        message={t.courses.deleteMsg(deleteTarget?.name ?? '')}
      />
    </div>
  )
}

export default CoursesPage
