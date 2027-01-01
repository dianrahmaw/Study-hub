import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Layers,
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
  createResource,
  createTopic,
  deleteResource,
  deleteTopic,
  fetchCourseNote,
  fetchCourses,
  fetchCourseStudyDuration,
  fetchResourcesByCourse,
  fetchTopicsByCourse,
  updateResource,
  updateTopic,
  upsertCourseNote,
} from '../lib/api'
import {
  RESOURCE_CATEGORIES,
  TOPIC_LEVELS,
  TOPIC_PRIORITIES,
  TOPIC_STATUSES,
} from '../lib/constants'
import {
  calculateTopicStats,
  formatDateTime,
  formatDuration,
  isValidHttpUrl,
} from '../lib/formatters'
import { getTimestampMs, mergeRowByUpdatedAt, removeRowById } from '../lib/realtime'
import {
  ResourceCategoryBadge,
  TopicPriorityBadge,
} from '../components/Badges'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'

const EMPTY_TOPIC = {
  title: '',
  description: '',
  level: 'core',
  priority: 'important',
  status: 'not_started',
  sort_order: 1,
}

const EMPTY_RESOURCE = {
  title: '',
  url: '',
  category: 'youtube',
}

const inputCls =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none transition'

export function CourseDetailPage({ courseId, initialTab = 'roadmap', navigate }) {
  const { user } = useAuth()
  const { lang, t } = useLanguage()
  const toast = useToast()

  const tabs = useMemo(
    () => [
      { id: 'roadmap', label: t.courseDetail.tabTopics, icon: Layers },
      { id: 'notes', label: t.courseDetail.tabNotes, icon: FileText },
      { id: 'overview', label: t.courseDetail.tabOverview, icon: BookOpen },
    ],
    [t.courseDetail],
  )

  const [activeTab, setActiveTab] = useState(
    ['roadmap', 'notes', 'overview'].includes(initialTab) ? initialTab : 'roadmap',
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [course, setCourse] = useState(null)
  const [topics, setTopics] = useState([])
  const [resources, setResources] = useState([])
  const [studySeconds, setStudySeconds] = useState(0)

  const [noteContent, setNoteContent] = useState('')
  const [noteUpdatedAt, setNoteUpdatedAt] = useState(null)
  const [noteSaveState, setNoteSaveState] = useState('idle')
  const lastSavedNoteRef = useRef('')
  const lastSavedNoteUpdatedAtRef = useRef(null)
  const noteLoadedRef = useRef(false)
  const noteTimerRef = useRef(null)

  const [topicModalOpen, setTopicModalOpen] = useState(false)
  const [editingTopic, setEditingTopic] = useState(null)
  const [topicForm, setTopicForm] = useState(EMPTY_TOPIC)
  const [savingTopic, setSavingTopic] = useState(false)
  const [deleteTopicTarget, setDeleteTopicTarget] = useState(null)
  const [deletingTopic, setDeletingTopic] = useState(false)

  const [resourceModalOpen, setResourceModalOpen] = useState(false)
  const [editingResource, setEditingResource] = useState(null)
  const [resourceForm, setResourceForm] = useState(EMPTY_RESOURCE)
  const [savingResource, setSavingResource] = useState(false)
  const [deleteResourceTarget, setDeleteResourceTarget] = useState(null)
  const [deletingResource, setDeletingResource] = useState(false)

  const userId = user?.id

  const applyCourseDetail = useCallback(
    (coursesData, topicsData, noteData, resourcesData, durationSec) => {
      const found = coursesData.find((c) => c.id === courseId) ?? null
      const initialNote = noteData?.content ?? ''
      setCourse(found)
      setTopics(topicsData)
      setResources(resourcesData)
      setStudySeconds(durationSec)
      setNoteContent(initialNote)
      lastSavedNoteRef.current = initialNote
      lastSavedNoteUpdatedAtRef.current = noteData?.updated_at ?? null
      setNoteUpdatedAt(noteData?.updated_at ?? null)
      setNoteSaveState('idle')
      noteLoadedRef.current = true
    },
    [courseId],
  )

  useEffect(() => {
    if (!userId || !courseId) return undefined
    let cancelled = false
    noteLoadedRef.current = false

    Promise.all([
      fetchCourses(),
      fetchTopicsByCourse(courseId),
      fetchCourseNote(userId, courseId),
      fetchResourcesByCourse(courseId),
      fetchCourseStudyDuration(courseId),
    ])
      .then(([coursesData, topicsData, noteData, resourcesData, durationSec]) => {
        if (cancelled) return
        applyCourseDetail(coursesData, topicsData, noteData, resourcesData, durationSec)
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
  }, [userId, courseId, applyCourseDetail, t.dashboard.loadError])

  useEffect(() => {
    if (!noteLoadedRef.current || !user?.id || !courseId) return undefined
    if (noteContent === lastSavedNoteRef.current) return undefined
    if (noteTimerRef.current) window.clearTimeout(noteTimerRef.current)

    noteTimerRef.current = window.setTimeout(async () => {
      try {
        const saved = await upsertCourseNote(user.id, courseId, noteContent)
        lastSavedNoteRef.current = noteContent
        lastSavedNoteUpdatedAtRef.current = saved.updated_at
        setNoteUpdatedAt(saved.updated_at)
        setNoteSaveState('saved')
      } catch {
        setNoteSaveState('error')
      }
    }, 800)

    return () => {
      if (noteTimerRef.current) window.clearTimeout(noteTimerRef.current)
    }
  }, [noteContent, user?.id, courseId])

  function handleNoteChange(value) {
    setNoteContent(value)
    setNoteSaveState(value !== lastSavedNoteRef.current ? 'saving' : 'saved')
  }

  const silentRefreshDetail = useCallback(async () => {
    if (!userId || !courseId) return
    try {
      const [coursesData, topicsData, noteData, resourcesData, durationSec] =
        await Promise.all([
          fetchCourses(),
          fetchTopicsByCourse(courseId),
          fetchCourseNote(userId, courseId),
          fetchResourcesByCourse(courseId),
          fetchCourseStudyDuration(courseId),
        ])
      const found = coursesData.find((c) => c.id === courseId) ?? null
      setCourse(found)
      setTopics(topicsData)
      setResources(resourcesData)
      setStudySeconds(durationSec)

      const remoteUpdatedMs = getTimestampMs(noteData?.updated_at)
      const localUpdatedMs = getTimestampMs(lastSavedNoteUpdatedAtRef.current)
      if (
        noteData &&
        remoteUpdatedMs > localUpdatedMs &&
        noteContent === lastSavedNoteRef.current
      ) {
        const nextContent = noteData.content ?? ''
        setNoteContent(nextContent)
        lastSavedNoteRef.current = nextContent
        lastSavedNoteUpdatedAtRef.current = noteData.updated_at
        setNoteUpdatedAt(noteData.updated_at)
      }
    } catch {
      // Keep local view intact until connection recovers
    }
  }, [userId, courseId, noteContent])

  useRealtimeSync(
    `course-${courseId}`,
    ['courses', 'topics', 'notes', 'resources', 'study_sessions'],
    {
      onEvent: (table, payload) => {
        if (table === 'topics') {
          if (payload.eventType === 'DELETE') {
            setTopics((prev) => removeRowById(prev, payload.old?.id))
          } else if (payload.new?.course_id === courseId) {
            setTopics((prev) =>
              mergeRowByUpdatedAt(prev, payload.new, (a, b) => a.sort_order - b.sort_order),
            )
          }
          return
        }
        if (table === 'resources') {
          if (payload.eventType === 'DELETE') {
            setResources((prev) => removeRowById(prev, payload.old?.id))
          } else if (payload.new?.course_id === courseId) {
            setResources((prev) => mergeRowByUpdatedAt(prev, payload.new))
          }
          return
        }
        if (table === 'courses' && payload.new?.id === courseId) {
          setCourse((prev) =>
            prev && getTimestampMs(payload.new.updated_at) >= getTimestampMs(prev.updated_at)
              ? { ...prev, ...payload.new }
              : prev,
          )
          return
        }
        if (table === 'notes' && payload.new?.course_id === courseId) {
          const remoteMs = getTimestampMs(payload.new.updated_at)
          const localMs = getTimestampMs(lastSavedNoteUpdatedAtRef.current)
          if (remoteMs > localMs && noteContent === lastSavedNoteRef.current) {
            const nextContent = payload.new.content ?? ''
            setNoteContent(nextContent)
            lastSavedNoteRef.current = nextContent
            lastSavedNoteUpdatedAtRef.current = payload.new.updated_at
            setNoteUpdatedAt(payload.new.updated_at)
          }
          return
        }
        if (table === 'study_sessions') {
          fetchCourseStudyDuration(courseId)
            .then((sec) => setStudySeconds(sec))
            .catch(() => {})
        }
      },
      onRefetch: silentRefreshDetail,
    },
  )

  const stats = useMemo(() => calculateTopicStats(topics), [topics])
  const fundamentalTopics = useMemo(
    () => topics.filter((topic) => topic.level === 'fundamental'),
    [topics],
  )
  const coreTopics = useMemo(() => topics.filter((topic) => topic.level === 'core'), [topics])

  function openCreateTopic(level = 'core') {
    const levelCount = topics.filter((topic) => topic.level === level).length
    setEditingTopic(null)
    setTopicForm({
      ...EMPTY_TOPIC,
      level,
      priority: level === 'fundamental' ? 'fundamental' : 'important',
      sort_order: levelCount + 1,
    })
    setTopicModalOpen(true)
  }

  function openEditTopic(topic) {
    setEditingTopic(topic)
    setTopicForm({
      title: topic.title,
      description: topic.description ?? '',
      level: topic.level,
      priority: topic.priority,
      status: topic.status,
      sort_order: topic.sort_order ?? 0,
    })
    setTopicModalOpen(true)
  }

  async function handleSaveTopic(event) {
    event.preventDefault()
    if (!topicForm.title.trim()) {
      toast.error(t.courseDetail.topicRequired)
      return
    }
    setSavingTopic(true)
    try {
      if (editingTopic) {
        const updated = await updateTopic(editingTopic.id, {
          title: topicForm.title.trim(),
          description: topicForm.description.trim(),
          level: topicForm.level,
          priority: topicForm.priority,
          status: topicForm.status,
          sort_order: Number(topicForm.sort_order ?? 0),
        })
        setTopics((prev) =>
          prev
            .map((item) => (item.id === updated.id ? updated : item))
            .sort((a, b) => a.sort_order - b.sort_order),
        )
        toast.success(t.courseDetail.topicUpdated)
      } else {
        const created = await createTopic(user.id, {
          ...topicForm,
          course_id: courseId,
        })
        setTopics((prev) =>
          [...prev, created].sort((a, b) => a.sort_order - b.sort_order),
        )
        toast.success(t.courseDetail.topicAdded)
      }
      setTopicModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.dashboard.loadError)
    } finally {
      setSavingTopic(false)
    }
  }

  async function handleQuickStatusChange(topic, nextStatus) {
    const previousStatus = topic.status
    setTopics((prev) =>
      prev.map((item) => (item.id === topic.id ? { ...item, status: nextStatus } : item)),
    )
    try {
      const updated = await updateTopic(topic.id, { status: nextStatus })
      setTopics((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
    } catch (err) {
      setTopics((prev) =>
        prev.map((item) => (item.id === topic.id ? { ...item, status: previousStatus } : item)),
      )
      toast.error(err instanceof Error ? err.message : t.dashboard.loadError)
    }
  }

  async function handleConfirmDeleteTopic() {
    if (!deleteTopicTarget) return
    setDeletingTopic(true)
    try {
      await deleteTopic(deleteTopicTarget.id)
      setTopics((prev) => prev.filter((item) => item.id !== deleteTopicTarget.id))
      toast.success(t.courseDetail.topicDeleted)
      setDeleteTopicTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.dashboard.loadError)
    } finally {
      setDeletingTopic(false)
    }
  }

  function openCreateResource() {
    setEditingResource(null)
    setResourceForm(EMPTY_RESOURCE)
    setResourceModalOpen(true)
  }

  function openEditResource(resource) {
    setEditingResource(resource)
    setResourceForm({
      title: resource.title,
      url: resource.url,
      category: resource.category,
    })
    setResourceModalOpen(true)
  }

  async function handleSaveResource(event) {
    event.preventDefault()
    if (!resourceForm.title.trim()) {
      toast.error(t.courseDetail.resRequired)
      return
    }
    if (!isValidHttpUrl(resourceForm.url)) {
      toast.error(t.courseDetail.resUrlError)
      return
    }
    setSavingResource(true)
    try {
      if (editingResource) {
        const updated = await updateResource(editingResource.id, resourceForm)
        setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
        toast.success(t.courseDetail.resUpdated)
      } else {
        const created = await createResource(user.id, {
          ...resourceForm,
          course_id: courseId,
        })
        setResources((prev) => [created, ...prev])
        toast.success(t.courseDetail.resAdded)
      }
      setResourceModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.dashboard.loadError)
    } finally {
      setSavingResource(false)
    }
  }

  async function handleConfirmDeleteResource() {
    if (!deleteResourceTarget) return
    setDeletingResource(true)
    try {
      await deleteResource(deleteResourceTarget.id)
      setResources((prev) => prev.filter((r) => r.id !== deleteResourceTarget.id))
      toast.success(t.courseDetail.resDeleted)
      setDeleteResourceTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.dashboard.loadError)
    } finally {
      setDeletingResource(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-line bg-surface p-6 text-sm text-ink-muted">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        {t.courseDetail.loading}
      </div>
    )
  }

  if (error || !course) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/courses')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.courseDetail.back}
        </button>
        <div className="flex items-start gap-2.5 rounded-xl border border-bad-line bg-bad-bg px-4 py-3 text-sm text-bad-ink">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error || t.courseDetail.notFound}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => navigate('/courses')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.courseDetail.back}
        </button>

        <header className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm text-ink-muted tabular-nums">
                {course.code}, {t.courses.credits(course.credits)}
              </p>
              <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
                {course.name}
              </h1>
            </div>
            <div className="w-full sm:w-56 space-y-1.5 shrink-0">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-ink-muted tabular-nums">
                  {t.courseDetail.understoodProgress(stats.completed, stats.total)}
                </span>
                <span className="font-semibold text-accent tabular-nums">
                  {stats.percentage}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-300"
                  style={{ width: `${stats.percentage}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex gap-1 overflow-x-auto border-b border-line">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'border-accent text-accent font-semibold'
                      : 'border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              )
            })}
          </div>
        </header>
      </div>

      {activeTab === 'roadmap' && (
        <div className="space-y-6">
          <RoadmapSection
            title={t.courseDetail.fundTitle}
            subtitle={t.courseDetail.fundSub}
            topics={fundamentalTopics}
            onAdd={() => openCreateTopic('fundamental')}
            onEdit={openEditTopic}
            onDelete={setDeleteTopicTarget}
            onStatusChange={handleQuickStatusChange}
            t={t}
          />
          <RoadmapSection
            title={t.courseDetail.coreTitle}
            subtitle={t.courseDetail.coreSub}
            topics={coreTopics}
            onAdd={() => openCreateTopic('core')}
            onEdit={openEditTopic}
            onDelete={setDeleteTopicTarget}
            onStatusChange={handleQuickStatusChange}
            t={t}
          />
        </div>
      )}

      {activeTab === 'notes' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-line bg-surface p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-ink">{t.courseDetail.notesTitle}</h2>
                <p className="text-xs text-ink-muted tabular-nums">
                  {noteUpdatedAt
                    ? t.courseDetail.notesUpdated(formatDateTime(noteUpdatedAt, lang))
                    : t.courseDetail.notesAuto}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium shrink-0 ${
                  noteSaveState === 'saving'
                    ? 'bg-warn-bg text-warn-ink'
                    : noteSaveState === 'saved'
                      ? 'bg-ok-bg text-ok-ink'
                      : noteSaveState === 'error'
                        ? 'bg-bad-bg text-bad-ink'
                        : 'bg-surface-subtle text-ink-muted'
                }`}
              >
                {noteSaveState === 'saving' && <Loader2 className="h-3 w-3 animate-spin" />}
                {noteSaveState === 'saved' && <CheckCircle2 className="h-3 w-3" />}
                {noteSaveState === 'saving'
                  ? t.courseDetail.notesSaving
                  : noteSaveState === 'saved'
                    ? t.courseDetail.notesSaved
                    : noteSaveState === 'error'
                      ? t.courseDetail.notesError
                      : t.courseDetail.notesReady}
              </span>
            </div>
            <textarea
              value={noteContent}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder={t.courseDetail.notesPlaceholder}
              rows={12}
              className="w-full resize-y rounded-lg border border-line bg-canvas/50 p-3.5 text-base sm:text-sm leading-relaxed text-ink placeholder:text-ink-muted/70 focus:border-accent focus:bg-surface focus:outline-none"
            />
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-ink">{t.courseDetail.resTitle}</h2>
                <p className="text-xs text-ink-muted tabular-nums">
                  {t.courseDetail.resCount(resources.length)}
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateResource}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {t.common.add}
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
              {resources.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-ink-muted">
                  {t.courseDetail.noRes}
                </p>
              ) : (
                resources.map((res) => (
                  <div
                    key={res.id}
                    className="flex items-start justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink hover:text-accent hover:underline break-words"
                      >
                        <span>{res.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                      <div className="mt-1.5">
                        <ResourceCategoryBadge category={res.category} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditResource(res)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                        aria-label={`${t.common.edit} ${res.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteResourceTarget(res)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-bad-bg hover:text-bad-ink cursor-pointer"
                        aria-label={`${t.common.delete} ${res.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'overview' && (
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
            <OverviewStat label={t.courseDetail.statTotal} value={stats.total} />
            <OverviewStat label={t.courseDetail.statDone} value={stats.completed} valueClass="text-ok-ink" />
            <OverviewStat label={t.courseDetail.statProgress} value={stats.inProgress} valueClass="text-warn-ink" />
            <OverviewStat label={t.courseDetail.statReview} value={stats.needsReview} valueClass="text-bad-ink" />
            <OverviewStat label={t.courseDetail.statPercent} value={`${stats.percentage}%`} valueClass="text-accent" />
            <OverviewStat label={t.courseDetail.statTime} value={formatDuration(studySeconds, lang)} />
          </div>

          <p className="text-sm text-ink-muted max-w-[65ch]">
            {t.courseDetail.overviewRule}{' '}
            <strong className="text-ink font-medium">{t.courseDetail.overviewRuleStrong}</strong>{' '}
            {t.courseDetail.overviewRuleEnd}
          </p>
        </section>
      )}

      <Modal
        open={topicModalOpen}
        onClose={() => setTopicModalOpen(false)}
        title={editingTopic ? t.courseDetail.editTopic : t.courseDetail.addTopic}
      >
        <form onSubmit={handleSaveTopic} className="space-y-4">
          <div>
            <label htmlFor="topic-title" className="block text-sm font-medium text-ink mb-1">
              {t.courseDetail.topicTitle}
            </label>
            <input
              id="topic-title"
              type="text"
              value={topicForm.title}
              onChange={(e) => setTopicForm((f) => ({ ...f, title: e.target.value }))}
              placeholder={t.courseDetail.topicPlaceholder}
              className={inputCls}
              required
            />
          </div>

          <div>
            <label htmlFor="topic-desc" className="block text-sm font-medium text-ink mb-1">
              {t.courseDetail.topicDesc}
            </label>
            <textarea
              id="topic-desc"
              rows={3}
              value={topicForm.description}
              onChange={(e) => setTopicForm((f) => ({ ...f, description: e.target.value }))}
              placeholder={t.courseDetail.topicDescPlaceholder}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="topic-level" className="block text-sm font-medium text-ink mb-1">
                {t.courseDetail.topicStage}
              </label>
              <select
                id="topic-level"
                value={topicForm.level}
                onChange={(e) => setTopicForm((f) => ({ ...f, level: e.target.value }))}
                className={inputCls}
              >
                {TOPIC_LEVELS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t.labels.topicLevels[opt.value]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="topic-priority" className="block text-sm font-medium text-ink mb-1">
                {t.courseDetail.topicPriority}
              </label>
              <select
                id="topic-priority"
                value={topicForm.priority}
                onChange={(e) => setTopicForm((f) => ({ ...f, priority: e.target.value }))}
                className={inputCls}
              >
                {TOPIC_PRIORITIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t.labels.topicPriorities[opt.value]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="topic-status" className="block text-sm font-medium text-ink mb-1">
                {t.courseDetail.topicStatus}
              </label>
              <select
                id="topic-status"
                value={topicForm.status}
                onChange={(e) => setTopicForm((f) => ({ ...f, status: e.target.value }))}
                className={inputCls}
              >
                {TOPIC_STATUSES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t.labels.topicStatuses[opt.value]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTopicModalOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={savingTopic}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
            >
              {savingTopic && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={resourceModalOpen}
        onClose={() => setResourceModalOpen(false)}
        title={editingResource ? t.courseDetail.editRes : t.courseDetail.addRes}
      >
        <form onSubmit={handleSaveResource} className="space-y-4">
          <div>
            <label htmlFor="res-title" className="block text-sm font-medium text-ink mb-1">
              {t.courseDetail.resTitleField}
            </label>
            <input
              id="res-title"
              type="text"
              value={resourceForm.title}
              onChange={(e) => setResourceForm((f) => ({ ...f, title: e.target.value }))}
              placeholder={t.courseDetail.resTitlePlaceholder}
              className={inputCls}
              required
            />
          </div>
          <div>
            <label htmlFor="res-url" className="block text-sm font-medium text-ink mb-1">
              {t.courseDetail.resUrl}
            </label>
            <input
              id="res-url"
              type="url"
              value={resourceForm.url}
              onChange={(e) => setResourceForm((f) => ({ ...f, url: e.target.value }))}
              placeholder="https://..."
              className={inputCls}
              required
            />
          </div>
          <div>
            <label htmlFor="res-category" className="block text-sm font-medium text-ink mb-1">
              {t.courseDetail.resType}
            </label>
            <select
              id="res-category"
              value={resourceForm.category}
              onChange={(e) => setResourceForm((f) => ({ ...f, category: e.target.value }))}
              className={inputCls}
            >
              {RESOURCE_CATEGORIES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t.labels.resourceCategories[opt.value]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setResourceModalOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={savingResource}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
            >
              {savingResource && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTopicTarget)}
        onClose={() => setDeleteTopicTarget(null)}
        onConfirm={handleConfirmDeleteTopic}
        loading={deletingTopic}
        title={t.courseDetail.deleteTopicTitle}
        message={t.courseDetail.deleteTopicMsg(deleteTopicTarget?.title ?? '')}
      />

      <ConfirmDialog
        open={Boolean(deleteResourceTarget)}
        onClose={() => setDeleteResourceTarget(null)}
        onConfirm={handleConfirmDeleteResource}
        loading={deletingResource}
        title={t.courseDetail.deleteResTitle}
        message={t.courseDetail.deleteResMsg(deleteResourceTarget?.title ?? '')}
      />
    </div>
  )
}

function RoadmapSection({
  title,
  subtitle,
  topics,
  onAdd,
  onEdit,
  onDelete,
  onStatusChange,
  t,
}) {
  const statusSelectStyle = {
    understood: 'bg-ok-bg text-ok-ink border-ok-line',
    in_progress: 'bg-warn-bg text-warn-ink border-warn-line',
    needs_review: 'bg-bad-bg text-bad-ink border-bad-line',
    not_started: 'bg-surface-subtle text-ink border-line',
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <p className="text-xs text-ink-muted">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="self-start inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent-soft transition cursor-pointer sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          {t.courseDetail.addTopic}
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
        {topics.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink-muted">
            {t.courseDetail.noTopics}
          </p>
        ) : (
          topics.map((topic) => (
            <div
              key={topic.id}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-ink">{topic.title}</h3>
                  <TopicPriorityBadge priority={topic.priority} />
                </div>
                {topic.description && (
                  <p className="mt-1 text-sm text-ink-muted leading-relaxed">
                    {topic.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  aria-label={`${t.courseDetail.topicStatus} ${topic.title}`}
                  value={topic.status}
                  onChange={(e) => onStatusChange(topic, e.target.value)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none cursor-pointer ${
                    statusSelectStyle[topic.status] ?? statusSelectStyle.not_started
                  }`}
                >
                  {TOPIC_STATUSES.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-surface text-ink">
                      {t.labels.topicStatuses[opt.value]}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => onEdit(topic)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                  aria-label={`${t.common.edit} ${topic.title}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(topic)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-bad-bg hover:text-bad-ink cursor-pointer"
                  aria-label={`${t.common.delete} ${topic.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  )
}

function OverviewStat({ label, value, valueClass = 'text-ink' }) {
  return (
    <div className="bg-surface p-4">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${valueClass}`}>{value}</p>
    </div>
  )
}

export default CourseDetailPage
