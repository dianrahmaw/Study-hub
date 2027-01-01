import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Moon,
  RotateCcw,
  Save,
  Sliders,
  Sun,
  Upload,
  User,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import {
  fetchProfile,
  fetchSettings,
  updateProfile,
  upsertSettings,
} from '../lib/api'
import {
  downloadBackupJson,
  exportAllUserData,
  importUserData,
  parseAndValidateBackup,
  resetUserData,
} from '../lib/backup'
import { Modal } from '../components/Modal'

export function SettingsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const userId = user?.id
  const fileInputRef = useRef(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Profile form
  const [fullName, setFullName] = useState('')
  const [semester, setSemester] = useState(4)
  const [academicYear, setAcademicYear] = useState('2026/2027')
  const [savingProfile, setSavingProfile] = useState(false)

  // Preferences form
  const [dailyTarget, setDailyTarget] = useState(120)
  const [defaultTimer, setDefaultTimer] = useState(25)
  const [theme, setTheme] = useState('light')
  const [savingPrefs, setSavingPrefs] = useState(false)

  // Backup / Restore state
  const [exporting, setExporting] = useState(false)
  const [importPreview, setImportPreview] = useState(null) // { payload, counts, fileName }
  const [importing, setImporting] = useState(false)

  // Reset confirmation
  const [resetModalOpen, setResetModalOpen] = useState(false)
  const [resetConfirmText, setResetConfirmText] = useState('')
  const [resetting, setResetting] = useState(false)

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false

    Promise.all([fetchProfile(userId), fetchSettings(userId)])
      .then(([profileData, settingsData]) => {
        if (cancelled) return
        if (profileData) {
          setFullName(profileData.full_name ?? '')
          setSemester(profileData.semester ?? 4)
          setAcademicYear(profileData.academic_year ?? '2026/2027')
        }
        if (settingsData) {
          setDailyTarget(settingsData.daily_study_target ?? 120)
          setDefaultTimer(settingsData.default_timer ?? 25)
          const nextTheme = settingsData.theme === 'dark' ? 'dark' : 'light'
          setTheme(nextTheme)
          document.documentElement.dataset.theme = nextTheme
        }
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan akun.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [userId])

  async function handleSaveProfile(event) {
    event.preventDefault()
    if (!userId) return
    setSavingProfile(true)
    try {
      await updateProfile(userId, {
        full_name: fullName,
        semester,
        academic_year: academicYear,
      })
      toast.success('Profil berhasil disimpan.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan profil.')
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleSavePreferences(event) {
    event.preventDefault()
    if (!userId) return
    setSavingPrefs(true)
    try {
      const saved = await upsertSettings(userId, {
        daily_study_target: dailyTarget,
        default_timer: defaultTimer,
        theme,
      })
      document.documentElement.dataset.theme = saved.theme
      toast.success('Preferensi belajar & tampilan berhasil disimpan.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan preferensi.')
    } finally {
      setSavingPrefs(false)
    }
  }

  async function handleExport() {
    if (!userId) return
    setExporting(true)
    try {
      const backup = await exportAllUserData(userId)
      downloadBackupJson(backup)
      toast.success('Backup JSON berhasil diunduh.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor data.')
    } finally {
      setExporting(false)
    }
  }

  function handleSelectImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      const result = parseAndValidateBackup(String(reader.result ?? ''))
      if (!result.valid) {
        toast.error(result.error)
        return
      }
      setImportPreview({
        payload: result.payload,
        counts: result.counts,
        fileName: file.name,
      })
    }
    reader.onerror = () => {
      toast.error('Gagal membaca file JSON.')
    }
    reader.readAsText(file)
  }

  async function handleConfirmImport() {
    if (!importPreview || !userId) return
    setImporting(true)
    try {
      await importUserData(userId, importPreview.payload)
      setImportPreview(null)
      toast.success('Import JSON selesai tanpa menghapus data lama.')
      // Refresh local form values in case profile/settings were imported
      const [profileData, settingsData] = await Promise.all([
        fetchProfile(userId),
        fetchSettings(userId),
      ])
      if (profileData) {
        setFullName(profileData.full_name ?? '')
        setSemester(profileData.semester ?? 4)
        setAcademicYear(profileData.academic_year ?? '2026/2027')
      }
      if (settingsData) {
        setDailyTarget(settingsData.daily_study_target ?? 120)
        setDefaultTimer(settingsData.default_timer ?? 25)
        const nextTheme = settingsData.theme === 'dark' ? 'dark' : 'light'
        setTheme(nextTheme)
        document.documentElement.dataset.theme = nextTheme
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengimpor backup JSON.')
    } finally {
      setImporting(false)
    }
  }

  async function handleConfirmReset() {
    if (!userId || resetConfirmText.trim().toUpperCase() !== 'RESET') return
    setResetting(true)
    try {
      await resetUserData(userId)
      setDailyTarget(120)
      setDefaultTimer(25)
      setTheme('light')
      document.documentElement.dataset.theme = 'light'
      setResetModalOpen(false)
      setResetConfirmText('')
      toast.success('Seluruh data akademik berhasil direset ke kondisi awal.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mereset data.')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-[#3B2F2F]">Settings</h1>
        <p className="mt-1 text-sm text-[#8C7A6B]">
          Kelola profil akademik, preferensi belajar, tema tampilan, dan backup/restore JSON.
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
          Memuat pengaturan...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Profile */}
          <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <User className="h-4 w-4 text-[#7A5C46]" />
              <h2 className="text-base font-semibold text-[#3B2F2F]">Profile</h2>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                  User Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap"
                  className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prof-sem" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                    Semester
                  </label>
                  <input
                    id="prof-sem"
                    type="number"
                    min={1}
                    max={14}
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prof-year" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                    Academic Year
                  </label>
                  <input
                    id="prof-year"
                    type="text"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="2026/2027"
                    className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 transition cursor-pointer"
              >
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Simpan Profil
              </button>
            </form>
          </section>

          {/* Learning Preferences & Appearance */}
          <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Sliders className="h-4 w-4 text-[#7A5C46]" />
              <h2 className="text-base font-semibold text-[#3B2F2F]">
                Learning Preferences &amp; Appearance
              </h2>
            </div>
            <form onSubmit={handleSavePreferences} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pref-target" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                    Daily Study Target (menit)
                  </label>
                  <input
                    id="pref-target"
                    type="number"
                    min={15}
                    max={720}
                    value={dailyTarget}
                    onChange={(e) => setDailyTarget(e.target.value)}
                    className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="pref-timer" className="block text-xs font-medium text-[#3B2F2F] mb-1">
                    Default Timer (menit)
                  </label>
                  <input
                    id="pref-timer"
                    type="number"
                    min={5}
                    max={180}
                    value={defaultTimer}
                    onChange={(e) => setDefaultTimer(e.target.value)}
                    className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5]/60 px-3 py-2 text-sm focus:border-[#7A5C46] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#3B2F2F] mb-2">Appearance</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
                      theme === 'light'
                        ? 'border-[#7A5C46] bg-[#FAF8F5] text-[#7A5C46]'
                        : 'border-[#EAE3D9] bg-white text-[#8C7A6B]'
                    }`}
                  >
                    <Sun className="h-4 w-4" />
                    Light Theme
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
                      theme === 'dark'
                        ? 'border-[#7A5C46] bg-[#FAF8F5] text-[#7A5C46]'
                        : 'border-[#EAE3D9] bg-white text-[#8C7A6B]'
                    }`}
                  >
                    <Moon className="h-4 w-4" />
                    Dark Theme
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPrefs}
                className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 transition cursor-pointer"
              >
                {savingPrefs ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Simpan Preferensi
              </button>
            </form>
          </section>

          {/* Data Management: Backup, Restore & Reset */}
          <section className="rounded-2xl border border-[#EAE3D9] bg-white p-5 sm:p-6 lg:col-span-2 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#3B2F2F]">Data Management</h2>
              <p className="mt-1 text-xs text-[#8C7A6B]">
                Ekspor seluruh 9 tabel ke JSON (schema v3.0). Proses import memvalidasi struktur,
                menampilkan preview, menghindari duplikasi, dan tidak menghapus data lama.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 transition cursor-pointer"
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Export Backup JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#3B2F2F] hover:border-[#7A5C46] transition cursor-pointer"
              >
                <Upload className="h-4 w-4 text-[#7A5C46]" />
                Import / Restore JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleSelectImportFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => {
                  setResetConfirmText('')
                  setResetModalOpen(true)
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E6C6BB] bg-[#F5E1DA] px-4 py-2.5 text-sm font-medium text-[#8A422D] hover:brightness-95 transition cursor-pointer sm:ml-auto"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Data Aplikasi
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Import Preview Modal */}
      <Modal
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title="Preview Import Backup JSON"
        subtitle={importPreview?.fileName ?? ''}
      >
        {importPreview && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-xl bg-[#E3EDE4] px-3.5 py-2.5 text-xs text-[#2F5E38]">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Validasi struktur &amp; schema v3.0 berhasil. Data lama tidak dihapus sebelum proses
                import selesai.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Object.entries(importPreview.counts).map(([tableName, count]) => (
                <div
                  key={tableName}
                  className="rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-3 py-2"
                >
                  <p className="text-[11px] text-[#8C7A6B]">{tableName}</p>
                  <p className="text-base font-bold text-[#3B2F2F]">{count}</p>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                disabled={importing}
                className="rounded-xl border border-[#EAE3D9] px-4 py-2 text-sm font-medium text-[#3B2F2F] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={importing}
                className="inline-flex items-center gap-2 rounded-xl bg-[#7A5C46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#674C39] disabled:opacity-60 cursor-pointer"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                Konfirmasi Import
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reset Confirmation Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Seluruh Data Akademik?"
        subtitle="Tindakan ini tidak dapat dibatalkan. Export backup JSON terlebih dahulu."
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[#8C7A6B]">
            Seluruh mata kuliah, topik, catatan, resource, tugas, event kalender, dan sesi belajar
            pada akun ini akan dihapus. Akun login Supabase Auth tetap aktif.
          </p>
          <div>
            <label htmlFor="reset-confirm" className="block text-xs font-medium text-[#3B2F2F] mb-1">
              Ketik <strong>RESET</strong> untuk mengonfirmasi
            </label>
            <input
              id="reset-confirm"
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="RESET"
              className="w-full rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#8A422D] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              disabled={resetting}
              className="rounded-xl border border-[#EAE3D9] px-4 py-2 text-sm font-medium text-[#3B2F2F] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              disabled={resetting || resetConfirmText.trim().toUpperCase() !== 'RESET'}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8A422D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#733524] disabled:opacity-50 cursor-pointer"
            >
              {resetting && <Loader2 className="h-4 w-4 animate-spin" />}
              Reset Sekarang
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default SettingsPage
