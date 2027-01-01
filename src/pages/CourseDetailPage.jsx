import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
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

const TABS = [
  { id: 'roadmap', label: 'Learning Roadmap', icon: Layers },
  { id: 'notes', label: 'Notes & Resources', icon: FileText },
  { id: 'overview', label: 'Course Overview', icon: BookOpen },
]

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

export function CourseDetailPage({ courseId, initialTab = 'roadmap', navigate }) {
  const { user } = useAuth()
  const toast = useToast()

  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'roadmap',
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [course, setCourse] = useState(null)
  const [topics, setTopics] = useState([])
  const [resources, setResources] = useState([])
  const [studySeconds, setStudySeconds] = useState(0)

  // Notes auto-save state
  const [noteContent, setNoteContent] = useState('')
  const [noteUpdatedAt, setNoteUpdatedAt] = useState(null)
  const [noteSaveState, setNoteSaveState] = useState('idle') // idle | saving | saved | error
  const lastSavedNoteRef = useRef('')
  const lastSavedNoteUpdatedAtRef = useRef(null)
  const noteLoadedRef = useRef(false)
  const noteTimerRef = useRef(null)

  // Topic modal state
  const [topicModalOpen, setTopicModalOpen] = useState(false)
  const [editingTopic, setEditingTopic] = useState(null)
  const [topicForm, setTopicForm] = useState(EMPTY_TOPIC)
  const [savingTopic, setSavingTopic] = useState(false)
  const [deleteTopicTarget, setDeleteTopicTarget] = useState(null)
  const [deletingTopic, setDeletingTopic] = useState(false)

  // Resource modal state
  const [resourceModalOpen, setResourceModalOpen] = useState(false)
  const [editingResource, setEditingResource] = useState(null)
  const [resourceForm, setResourceForm] = useState(EMPTY_RESOURCE)
  const [savingResource, setSavingResource] = useState(false)
  const [deleteResourceTarget, setDeleteResourceTarget] = useState(null)
  const [deletingResource, setDeletingResource] = useState(false)

  const userId = user?.id

  const applyCourseDetail = useCallback((coursesData, topicsData, noteData, resourcesData, durationSec) => {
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
  }, [courseId])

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
        setError(err instanceof Error ? err.message : 'Gagal memuat detail mata kuliah.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [userId, courseId, applyCourseDetail])

  // Debounced auto-save for notes (only writes when content differs from last saved value)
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
    if (value !== lastSavedNoteRef.current) {
      setNoteSaveState('saving')
    } else {
      setNoteSaveState('saved')
    }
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

      // Update note only if remote is strictly newer and user isn't mid-edit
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
    () => topics.filter((t) => t.level === 'fundamental'),
    [topics],
  )
  const coreTopics = useMemo(() => topics.filter((t) => t.level === 'core'), [topics])

  // Topic CRUD handlers
  function openCreateTopic(level = 'core') {
    const levelCount = topics.filter((t) => t.level === level).length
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
      toast.error('Judul materi wajib diisi.')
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
            .map((t) => (t.id === updated.id ? updated : t))
            .sort((a, b) => a.sort_order - b.sort_order),
        )
        toast.success('Topik berhasil diperbarui.')
      } else {
        const created = await createTopic(user.id, {
          ...topicForm,
          course_id: courseId,
        })
        setTopics((prev) =>
          [...prev, created].sort((a, b) => a.sort_order - b.sort_order),
        )
        toast.success('Topik baru ditambahkan.')
      }
      setTopicModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan topik.')
    } finally {
      setSavingTopic(false)
    }
  }

  // Optimistic status update with rollback on error
  async function handleQuickStatusChange(topic, nextStatus) {
    const previousStatus = topic.status
    setTopics((prev) =>
      prev.map((t) => (t.id === topic.id ? { ...t, status: nextStatus } : t)),
    )
    try {
      const updated = await updateTopic(topic.id, { status: nextStatus })
      setTopics((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
    } catch (err) {
      setTopics((prev) =>
        prev.map((t) => (t.id === topic.id ? { ...t, status: previousStatus } : t)),
      )
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui status topik.')
    }
  }

  async function handleConfirmDeleteTopic() {
    if (!deleteTopicTarget) return
    setDeletingTopic(true)
    try {
      await deleteTopic(deleteTopicTarget.id)
      setTopics((prev) => prev.filter((t) => t.id !== deleteTopicTarget.id))
      toast.success('Topik berhasil dihapus.')
      setDeleteTopicTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus topik.')
    } finally {
      setDeletingTopic(false)
    }
  }

  // Resource CRUD handlers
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
      toast.error('Judul resource wajib diisi.')
      return
    }
    if (!isValidHttpUrl(resourceForm.url)) {
      toast.error('URL harus valid dan diawali http:// atau https://')
      return
    }
    setSavingResource(true)
    try {
      if (editingResource) {
        const updated = await updateResource(editingResource.id, resourceForm)
        setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
        toast.success('Resource berhasil diperbarui.')
      } else {
        const created = await createResource(user.id, {
          ...resourceForm,
          course_id: courseId,
        })
        setResources((prev) => [created, ...prev])
        toast.success('Resource berhasil ditambahkan.')
      }
      setResourceModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan resource.')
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
      toast.success('Resource berhasil dihapus.')
      setDeleteResourceTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus resource.')
    } finally {
      setDeletingResource(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-[#EAE3D9] bg-white p-8 text-sm text-[#8C7A6B]">
        <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
        Memuat detail mata kuliah...
      </div>
    )
  }

  if (error || !course) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/courses')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7A5C46] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke My Courses
        </button>
        <div className="flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#F5E1DA] px-4 py-3 text-sm text-[#8A422D]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error || 'Mata kuliah tidak ditemukan.'}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/courses')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A5C46] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke My Courses
        </button>

        <div className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-block rounded-lg border border-[#EAE3D9] bg-[#FAF8F5] px-2.5 py-0.5 text-xs font-semibold text-[#7A5C46]">
                {course.code} • {course.credits} SKS
              </span>
              <h1 className="mt-2 text-2xl font-bold text-[#3B2F2F]">{course.name}</h1>
              <p className="mt-1 text-sm text-[#8C7A6B]">
                {stats.completed} dari {stats.total} topik berstatus Understood ({stats.percentage}%)
              </p>
            </div>
            <div className="w-full sm:w-52 shrink-0">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#8C7A6B]">Progress</span>
                <span className="font-bold text-[#3B2F2F]">{stats.percentage}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAE3D9]">
                <div
                  className="h-full rounded-full bg-[#7A5C46] transition-[width] duration-300"
                  style={{ width: `${stats.percentage}%` }}
                />
              </div>
            </div>
          </div>

          {/* 3 Tabs */}
          <div className="mt-5 flex gap-1.5 overflow-x-auto border-t border-[#EAE3D9] pt-4">
            {TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-[#7A5C46] text-white'
                      : 'border border-[#EAE3D9] bg-[#FAF8F5] text-[#8C7A6B] hover:text-[#3B2F2F]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* Tab A: Learning Roadmap */}
      {activeTab === 'roadmap' && (
        <div className="space-y-5">
          <RoadmapSection
            title="Fundamental Level"
            subtitle="Pondasi materi semester 1–3 untuk mengejar ketertinggalan"
            topics={fundamentalTopics}
            onAdd={() => openCreateTopic('fundamental')}
            onEdit={openEditTopic}
            onDelete={setDeleteTopicTarget}
            onStatusChange={handleQuickStatusChange}
          />
          <RoadmapSection
            title="Semester 4 Core Materials"
            subtitle="Materi inti perkuliahan semester 4"
            topics={coreTopics}
            onAdd={() => openCreateTopic('core')}
            onEdit={openEditTopic}
            onDelete={setDeleteTopicTarget}
            onStatusChange={handleQuickStatusChange}
          />
        </div>
      )}

      {/* Tab B: Notes & Resources */}
      {activeTab === 'notes' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Auto-saving Notes */}
          <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base font-semibold text-[#3B2F2F]">Catatan Mata Kuliah</h2>
                <p className="text-xs text-[#8C7A6B]">
                  {noteUpdatedAt
                    ? `Terakhir diperbarui: ${formatDateTime(noteUpdatedAt)}`
                    : 'Auto-save aktif ke Supabase'}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium shrink-0 ${
                  noteSaveState === 'saving'
                    ? 'bg-[#F7ECD5] text-[#7A5A1E]'
                    : noteSaveState === 'saved'
                      ? 'bg-[#E3EDE4] text-[#2F5E38]'
                      : noteSaveState === 'error'
                        ? 'bg-[#F5E1DA] text-[#8A422D]'
                        : 'bg-[#FAF8F5] text-[#8C7A6B]'
                }`}
              >
                {noteSaveState === 'saving' && <Loader2 className="h-3 w-3 animate-spin" />}
                {noteSaveState === 'saved' && <CheckCircle2 className="h-3 w-3" />}
                {noteSaveState === 'saving'
                  ? 'Menyimpan...'
                  : noteSaveState === 'saved'
                    ? 'Tersimpan'
                    : noteSaveState === 'error'
                      ? 'Gagal simpan'
                      : 'Siap'}
              </span>
            </div>
            <textarea
              value={noteContent}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder="Tulis ringkasan materi, poin penting dosen, atau pertanyaan untuk direview..."
              rows={12}
              className="w-full resize-y rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 p-3.5 text-sm leading-relaxed text-[#3B2F2F] placeholder:text-[#8C7A6B]/70 focus:border-[#7A5C46] focus:bg-white focus:outline-none"
            />
          </section>

          {/* Resources CRUD */}
          <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#3B2F2F]">Learning Resources</h2>
                <p className="text-xs text-[#8C7A6B]">{resources.length} referensi tersimpan</p>
              </div>
              <button
                type="button"
                onClick={openCreateResource}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#7A5C46] px-3 py-2 text-xs font-semibold text-white hover:bg-[#674C39] transition cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah
              </button>
            </div>

            {resources.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#EAE3D9] bg-[#FAF8F5] px-4 py-8 text-center text-xs text-[#8C7A6B]">
                Belum ada resource pembelajaran. Tambahkan tautan YouTube, artikel, dokumentasi,
                e-book, atau modul.
              </p>
            ) : (
              <div className="space-y-2.5">
                {resources.map((res) => (
                  <div
                    key={res.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/50 p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3B2F2F] hover:text-[#7A5C46] hover:underline break-all"
                      >
                        <span>{res.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                      <div className="mt-1.5 flex items-center gap-2">
                        <ResourceCategoryBadge category={res.category} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditResource(res)}
                        className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-white hover:text-[#3B2F2F] cursor-pointer"
                        aria-label={`Edit ${res.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteResourceTarget(res)}
                        className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#F5E1DA] hover:text-[#8A422D] cursor-pointer"
                        aria-label={`Hapus ${res.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab C: Course Overview */}
      {activeTab === 'overview' && (
        <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#3B2F2F]">Course Overview</h2>
            <p className="text-xs text-[#8C7A6B]">
              Ringkasan progres aktual berdasarkan status topik dan sesi belajar
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <OverviewStat label="Total Topics" value={stats.total} tone="bg-[#FAF8F5] text-[#3B2F2F]" />
            <OverviewStat label="Completed" value={stats.completed} tone="bg-[#E3EDE4] text-[#2F5E38]" />
            <OverviewStat label="In Progress" value={stats.inProgress} tone="bg-[#F7ECD5] text-[#7A5A1E]" />
            <OverviewStat label="Needs Review" value={stats.needsReview} tone="bg-[#F5E1DA] text-[#8A422D]" />
            <OverviewStat label="Progress" value={`${stats.percentage}%`} tone="bg-[#FAF8F5] text-[#7A5C46]" />
            <OverviewStat
              label="Study Duration"
              value={formatDuration(studySeconds)}
              tone="bg-[#FAF8F5] text-[#3B2F2F]"
              icon={Clock}
            />
          </div>

          <div className="rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 p-4 text-xs text-[#8C7A6B] leading-relaxed">
            Aturan perhitungan PRD: hanya topik dengan status <strong className="text-[#3B2F2F]">Understood</strong>{' '}
            yang dihitung sebagai materi selesai. Status lain (<em>Not Started</em>,{' '}
            <em>In Progress</em>, <em>Needs Review</em>) belum masuk ke persentase selesai.
          </div>
        </section>
      )}

      {/* Topic Modal */}
      <Modal
        open={topicModalOpen}
        onClose={() => setTopicModalOpen(false)}
        title={editingTopic ? 'Edit Topik' : 'Tambah Topik Roadmap'}
      >
        <form onSubmit={handleSaveTopic} className="space-y-4">
          <div>
            <label htmlFor="topic-title" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Judul Materi
            </label>
            <input
              id="topic-title"
              type="text"
              value={topicForm.title}
              onChange={(e) => setTopicForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Contoh: Inheritance & Polymorphism"
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="topic-desc" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Deskripsi
            </label>
            <textarea
              id="topic-desc"
              rows={3}
              value={topicForm.description}
              onChange={(e) => setTopicForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Poin-poin penting yang perlu dikuasai..."
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="topic-level" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Level
              </label>
              <select
                id="topic-level"
                value={topicForm.level}
                onChange={(e) => setTopicForm((f) => ({ ...f, level: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              >
                {TOPIC_LEVELS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="topic-priority" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Priority
              </label>
              <select
                id="topic-priority"
                value={topicForm.priority}
                onChange={(e) => setTopicForm((f) => ({ ...f, priority: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              >
                {TOPIC_PRIORITIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="topic-status" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Status
              </label>
              <select
                id="topic-status"
                value={topicForm.status}
                onChange={(e) => setTopicForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              >
                {TOPIC_STATUSES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setTopicModalOpen(false)}
              className="rounded-xl border border-[#EAE3D9] px-4 py-2 text-sm font-medium text-[#3B2F2F] hover:bg-[#FAF8F5] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingTopic}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 cursor-pointer"
            >
              {savingTopic && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* Resource Modal */}
      <Modal
        open={resourceModalOpen}
        onClose={() => setResourceModalOpen(false)}
        title={editingResource ? 'Edit Resource' : 'Tambah Learning Resource'}
      >
        <form onSubmit={handleSaveResource} className="space-y-4">
          <div>
            <label htmlFor="res-title" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Judul
            </label>
            <input
              id="res-title"
              type="text"
              value={resourceForm.title}
              onChange={(e) => setResourceForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Dokumentasi Resmi / Video Tutorial"
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              required
            />
          </div>
          <div>
            <label htmlFor="res-url" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              URL
            </label>
            <input
              id="res-url"
              type="url"
              value={resourceForm.url}
              onChange={(e) => setResourceForm((f) => ({ ...f, url: e.target.value }))}
              placeholder="https://..."
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              required
            />
          </div>
          <div>
            <label htmlFor="res-category" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Kategori
            </label>
            <select
              id="res-category"
              value={resourceForm.category}
              onChange={(e) => setResourceForm((f) => ({ ...f, category: e.target.value }))}
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
            >
              {RESOURCE_CATEGORIES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setResourceModalOpen(false)}
              className="rounded-xl border border-[#EAE3D9] px-4 py-2 text-sm font-medium text-[#3B2F2F] hover:bg-[#FAF8F5] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingResource}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 cursor-pointer"
            >
              {savingResource && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTopicTarget)}
        onClose={() => setDeleteTopicTarget(null)}
        onConfirm={handleConfirmDeleteTopic}
        loading={deletingTopic}
        title="Hapus Topik?"
        message={`Topik "${deleteTopicTarget?.title ?? ''}" akan dihapus dari roadmap mata kuliah ini.`}
      />

      <ConfirmDialog
        open={Boolean(deleteResourceTarget)}
        onClose={() => setDeleteResourceTarget(null)}
        onConfirm={handleConfirmDeleteResource}
        loading={deletingResource}
        title="Hapus Resource?"
        message={`Tautan "${deleteResourceTarget?.title ?? ''}" akan dihapus dari daftar referensi.`}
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
}) {
  const statusSelectStyle = {
    understood: 'bg-[#E3EDE4] text-[#2F5E38] border-[#C8DAC9]',
    in_progress: 'bg-[#F7ECD5] text-[#7A5A1E] border-[#E5CE9A]',
    needs_review: 'bg-[#F7ECD5] text-[#8A5A14] border-[#E5CE9A]',
    not_started: 'bg-[#F5E1DA] text-[#8A422D] border-[#E6C6BB]',
  }

  return (
    <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#3B2F2F]">{title}</h2>
          <p className="text-xs text-[#8C7A6B]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="self-start inline-flex items-center gap-1.5 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#7A5C46] hover:border-[#7A5C46] transition cursor-pointer sm:self-center"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Topik
        </button>
      </div>

      {topics.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#EAE3D9] bg-[#FAF8F5] px-4 py-6 text-center text-xs text-[#8C7A6B]">
          Belum ada topik pada bagian ini.
        </p>
      ) : (
        <div className="space-y-2.5">
          {topics.map((topic) => (
            <div
              key={topic.id}
              className="flex flex-col gap-3 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#3B2F2F]">{topic.title}</h3>
                  <TopicPriorityBadge priority={topic.priority} />
                </div>
                {topic.description && (
                  <p className="mt-1 text-xs text-[#8C7A6B] leading-relaxed">
                    {topic.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label={`Status untuk ${topic.title}`}
                  value={topic.status}
                  onChange={(e) => onStatusChange(topic, e.target.value)}
                  className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer ${
                    statusSelectStyle[topic.status] ?? statusSelectStyle.not_started
                  }`}
                >
                  {TOPIC_STATUSES.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-white text-[#3B2F2F]">
                      {opt.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => onEdit(topic)}
                  className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-white hover:text-[#3B2F2F] cursor-pointer"
                  aria-label={`Edit ${topic.title}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(topic)}
                  className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#F5E1DA] hover:text-[#8A422D] cursor-pointer"
                  aria-label={`Hapus ${topic.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function OverviewStat({ label, value, tone, icon }) {
  const Icon = icon
  return (
    <div className={`rounded-xl border border-[#EAE3D9] p-3.5 ${tone}`}>
      <div className="flex items-center justify-between gap-1">
        <p className="text-[11px] font-medium opacity-80">{label}</p>
        {Icon && <Icon className="h-3.5 w-3.5 opacity-70 shrink-0" />}
      </div>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  )
}

export default CourseDetailPage
