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

export function TasksPage({ openNewOnMount = false }) {
  const { user } = useAuth()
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
        setError(err instanceof Error ? err.message : 'Gagal memuat daftar tugas.')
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
          // Refetch so joined courses(code, name) stays accurate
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
        deadlineInfo: getDeadlineInfo(task.deadline, task.status),
      })),
    [tasks],
  )

  const tabCounts = useMemo(
    () => ({
      all: enrichedTasks.length,
      todo: enrichedTasks.filter((t) => t.status === 'todo').length,
      in_progress: enrichedTasks.filter((t) => t.status === 'in_progress').length,
      completed: enrichedTasks.filter((t) => t.status === 'completed').length,
      overdue: enrichedTasks.filter((t) => t.deadlineInfo.isOverdue).length,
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
      toast.error('Judul tugas wajib diisi.')
      return
    }
    setSaving(true)
    try {
      if (editingTask) {
        const updated = await updateTask(editingTask.id, form)
        setTasks((prev) =>
          prev
            .map((t) => (t.id === updated.id ? updated : t))
            .sort((a, b) => {
              if (!a.deadline && !b.deadline) return 0
              if (!a.deadline) return 1
              if (!b.deadline) return -1
              return a.deadline.localeCompare(b.deadline)
            }),
        )
        toast.success('Tugas diperbarui & deadline disinkronkan ke kalender.')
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
        toast.success('Tugas baru ditambahkan.')
      }
      setModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan tugas.')
    } finally {
      setSaving(false)
    }
  }

  // Optimistic status update with rollback
  async function handleStatusChange(task, nextStatus) {
    const previousStatus = task.status
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)),
    )
    try {
      const updated = await updateTask(task.id, { status: nextStatus })
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: previousStatus } : t)),
      )
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah status tugas.')
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteTask(deleteTarget.id)
      setTasks((prev) => prev.filter((t) => t.id !== deleteTarget.id))
      toast.success('Tugas dihapus.')
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus tugas.')
    } finally {
      setDeleting(false)
    }
  }

  const statusSelectStyle = {
    completed: 'bg-[#E3EDE4] text-[#2F5E38] border-[#C8DAC9]',
    in_progress: 'bg-[#F7ECD5] text-[#7A5A1E] border-[#E5CE9A]',
    todo: 'bg-[#F5E1DA] text-[#8A422D] border-[#E6C6BB]',
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#3B2F2F]">Task Manager</h1>
          <p className="mt-1 text-sm text-[#8C7A6B]">
            Deadline tugas tersinkronisasi otomatis ke Academic Calendar tanpa duplikasi.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="self-start inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] transition cursor-pointer sm:self-center"
        >
          <Plus className="h-4 w-4" />
          Add Task
        </button>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#EAE3D9] bg-[#F5E1DA] px-4 py-3 text-sm text-[#8A422D]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters Panel */}
      <section className="rounded-2xl border border-[#EAE3D9] bg-white p-4 space-y-4">
        {/* Status Filter Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {TASK_FILTER_TABS.map((tab) => {
            const isActive = statusTab === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusTab(tab.value)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-[#7A5C46] text-white'
                    : 'border border-[#EAE3D9] bg-[#FAF8F5] text-[#8C7A6B] hover:text-[#3B2F2F]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    isActive ? 'bg-white/25 text-white' : 'bg-[#EAE3D9] text-[#3B2F2F]'
                  }`}
                >
                  {tabCounts[tab.value] ?? 0}
                </span>
              </button>
            )
          })}
        </div>

        {/* Search & Secondary Filters */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7A6B]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul atau deskripsi..."
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 py-2 pl-9 pr-3 text-xs focus:border-[#7A5C46] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter mata kuliah"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-xs focus:border-[#7A5C46] focus:bg-white focus:outline-none"
          >
            <option value="all">Semua Mata Kuliah</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code} — {course.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter prioritas"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-xs focus:border-[#7A5C46] focus:bg-white focus:outline-none"
          >
            <option value="all">Semua Prioritas</option>
            {TASK_PRIORITIES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter kategori"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-xs focus:border-[#7A5C46] focus:bg-white focus:outline-none"
          >
            <option value="all">Semua Kategori</option>
            {TASK_CATEGORIES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Task List */}
      {loading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#EAE3D9] bg-white p-8 text-sm text-[#8C7A6B]">
          <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
          Memuat daftar tugas...
        </div>
      ) : filteredTasks.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[#D9C7B8] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#3B2F2F]">
            {tasks.length === 0 ? 'Belum ada tugas tercatat' : 'Tidak ada tugas yang cocok dengan filter'}
          </p>
          <p className="mt-1 text-xs text-[#8C7A6B]">
            {tasks.length === 0
              ? 'Mulai tambahkan tugas, kuis, proyek, atau jadwal UTS/UAS.'
              : 'Ubah kata kunci pencarian atau filter status untuk melihat tugas lainnya.'}
          </p>
          {tasks.length === 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#7A5C46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#674C39] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Tugas Pertama
            </button>
          )}
        </section>
      ) : (
        <section className="space-y-3">
          {filteredTasks.map((task) => {
            const isCompleted = task.status === 'completed'
            return (
              <article
                key={task.id}
                className="flex flex-col gap-3 rounded-2xl border border-[#EAE3D9] bg-white p-4 transition hover:border-[#D9C7B8] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusChange(task, isCompleted ? 'todo' : 'completed')
                    }
                    className="mt-0.5 shrink-0 text-[#7A5C46] hover:opacity-80 cursor-pointer"
                    aria-label={isCompleted ? 'Tandai belum selesai' : 'Tandai selesai'}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5 text-[#2F5E38]" />
                    ) : (
                      <Circle className="h-5 w-5 text-[#D9C7B8]" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <h2
                      className={`text-sm font-semibold leading-snug ${
                        isCompleted ? 'line-through text-[#8C7A6B]' : 'text-[#3B2F2F]'
                      }`}
                    >
                      {task.title}
                    </h2>
                    {task.description && (
                      <p className="mt-1 text-xs text-[#8C7A6B] leading-relaxed">
                        {task.description}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {task.courses?.name && (
                        <span className="inline-flex items-center rounded-full bg-[#FAF8F5] border border-[#EAE3D9] px-2.5 py-0.5 text-xs font-medium text-[#3B2F2F]">
                          {task.courses.code}
                        </span>
                      )}
                      <TaskCategoryBadge category={task.category} />
                      <TaskPriorityBadge priority={task.priority} />
                      <DeadlineBadge info={task.deadlineInfo} />
                      {task.deadline && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#8C7A6B]">
                          <Calendar className="h-3 w-3" />
                          {formatShortDate(task.deadline)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                  <select
                    aria-label={`Status untuk ${task.title}`}
                    value={task.status}
                    onChange={(e) => handleStatusChange(task, e.target.value)}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer ${
                      statusSelectStyle[task.status] ?? statusSelectStyle.todo
                    }`}
                  >
                    {TASK_STATUSES.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-white text-[#3B2F2F]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#FAF8F5] hover:text-[#3B2F2F] cursor-pointer"
                    aria-label={`Edit ${task.title}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#F5E1DA] hover:text-[#8A422D] cursor-pointer"
                    aria-label={`Hapus ${task.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            )
          })}
        </section>
      )}

      {/* Add/Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Tugas' : 'Add Task'}
        subtitle="Jika deadline diisi, event otomatis muncul di Academic Calendar."
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Task Title
            </label>
            <input
              id="task-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Contoh: Laporan Praktikum PBO Modul 3"
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="task-desc" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Description
            </label>
            <textarea
              id="task-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Catatan tambahan atau tautan instruksi tugas..."
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="task-course" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Course
              </label>
              <select
                id="task-course"
                value={form.course_id}
                onChange={(e) => setForm((f) => ({ ...f, course_id: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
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
              <label htmlFor="task-deadline" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Deadline
              </label>
              <input
                id="task-deadline"
                type="date"
                value={form.deadline}
                onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="task-category" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Category
              </label>
              <select
                id="task-category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              >
                {TASK_CATEGORIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Priority
              </label>
              <select
                id="task-priority"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              >
                {TASK_PRIORITIES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-status" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Status
              </label>
              <select
                id="task-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              >
                {TASK_STATUSES.map((opt) => (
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
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-[#EAE3D9] px-4 py-2 text-sm font-medium text-[#3B2F2F] hover:bg-[#FAF8F5] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Hapus Tugas?"
        message={`Tugas "${deleteTarget?.title ?? ''}" beserta event kalender yang terhubung akan dihapus permanen.`}
      />
    </div>
  )
}

export default TasksPage
