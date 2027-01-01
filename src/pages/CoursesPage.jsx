import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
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

export function CoursesPage({ navigate }) {
  const { user } = useAuth()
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
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar mata kuliah.')
    } finally {
      setLoading(false)
    }
  }, [])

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
        setError(err instanceof Error ? err.message : 'Gagal memuat daftar mata kuliah.')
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
      toast.error('Kode dan nama mata kuliah wajib diisi.')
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
        toast.success('Mata kuliah berhasil diperbarui.')
      } else {
        const created = await createCourse(user.id, form)
        setCourses((prev) =>
          [...prev, created].sort((a, b) => a.sort_order - b.sort_order),
        )
        toast.success('Mata kuliah berhasil ditambahkan.')
      }
      setModalOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan mata kuliah.')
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
      setTopics((prev) => prev.filter((t) => t.course_id !== deleteTarget.id))
      toast.success(`Mata kuliah ${deleteTarget.code} dihapus.`)
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus mata kuliah.')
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
      toast.success('8 mata kuliah awal (21 SKS) & topik berhasil dimuat.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat mata kuliah awal.')
    } finally {
      setSeeding(false)
    }
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#3B2F2F]">My Courses</h1>
          <p className="mt-1 text-sm text-[#8C7A6B]">
            {courses.length} mata kuliah • Total {totalCredits} SKS
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="self-start inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] transition cursor-pointer sm:self-center"
        >
          <Plus className="h-4 w-4" />
          Tambah Mata Kuliah
        </button>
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
          Memuat daftar mata kuliah...
        </div>
      ) : courses.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[#D9C7B8] bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF8F5] text-[#7A5C46]">
            <BookOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-[#3B2F2F]">
            Belum ada mata kuliah tersimpan
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#8C7A6B]">
            Anda dapat menambahkan mata kuliah satu per satu sesuai KRS, atau memuat 8 mata kuliah
            template Informatika Semester 4 (total 21 SKS) beserta topik awal yang dapat diedit
            kapan saja.
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={handleSeedStarter}
              disabled={seeding}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 transition cursor-pointer"
            >
              {seeding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Muat 8 Mata Kuliah Awal (21 SKS)
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#3B2F2F] hover:border-[#D9C7B8] transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Tambah Manual
            </button>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                className="flex flex-col rounded-2xl border border-[#EAE3D9] bg-white p-5 transition hover:border-[#D9C7B8]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block rounded-lg bg-[#FAF8F5] px-2 py-0.5 text-[11px] font-semibold text-[#7A5C46] border border-[#EAE3D9]">
                      {course.code} • {course.credits} SKS
                    </span>
                    <h2 className="mt-2 text-base font-semibold text-[#3B2F2F] leading-snug">
                      {course.name}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(course)}
                      className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#FAF8F5] hover:text-[#3B2F2F] transition cursor-pointer"
                      aria-label={`Edit ${course.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(course)}
                      className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#F5E1DA] hover:text-[#8A422D] transition cursor-pointer"
                      aria-label={`Hapus ${course.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[#8C7A6B]">
                      {stats.completed}/{stats.total} topik selesai
                    </span>
                    <span className="font-semibold text-[#3B2F2F]">{stats.percentage}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE3D9]">
                    <div
                      className="h-full rounded-full bg-[#7A5C46] transition-[width] duration-300"
                      style={{ width: `${stats.percentage}%` }}
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-full bg-[#E3EDE4] px-2 py-0.5 text-[#2F5E38]">
                    {stats.completed} Understood
                  </span>
                  <span className="rounded-full bg-[#F7ECD5] px-2 py-0.5 text-[#7A5A1E]">
                    {stats.inProgress} Progress
                  </span>
                  {stats.needsReview > 0 && (
                    <span className="rounded-full bg-[#F5E1DA] px-2 py-0.5 text-[#8A422D]">
                      {stats.needsReview} Review
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/courses/${course.id}`)}
                  className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-[#7A5C46] hover:border-[#7A5C46] hover:bg-white transition cursor-pointer"
                >
                  Buka Detail Mata Kuliah
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </article>
            )
          })}
        </section>
      )}

      {/* Add/Edit Course Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCourse ? 'Edit Mata Kuliah' : 'Tambah Mata Kuliah'}
        subtitle="Kode mata kuliah harus unik untuk akun Anda."
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="course-code" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                Kode MK
              </label>
              <input
                id="course-code"
                type="text"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="IF2401"
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
                required
              />
            </div>
            <div>
              <label htmlFor="course-credits" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                SKS
              </label>
              <input
                id="course-credits"
                type="number"
                min={1}
                max={10}
                value={form.credits}
                onChange={(e) => setForm((f) => ({ ...f, credits: e.target.value }))}
                className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="course-name" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Nama Mata Kuliah
            </label>
            <input
              id="course-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Pemrograman Berorientasi Objek"
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="course-order" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Urutan Tampil
            </label>
            <input
              id="course-order"
              type="number"
              min={0}
              value={form.sort_order}
              onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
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
        title="Hapus Mata Kuliah?"
        message={`Menghapus "${deleteTarget?.name ?? ''}" akan ikut menghapus topik, catatan, dan resource terkait mata kuliah ini. Riwayat tugas dan sesi belajar tetap tersimpan.`}
      />
    </div>
  )
}

export default CoursesPage
