import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Upload,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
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
import { applyTheme } from '../lib/theme'
import { LanguageSwitch } from '../components/LanguageSwitch'
import { Modal } from '../components/Modal'

const inputCls =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none transition'

export function SettingsPage() {
  const { user } = useAuth()
  const { t } = useLanguage()
  const toast = useToast()
  const userId = user?.id
  const fileInputRef = useRef(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [fullName, setFullName] = useState('')
  const [semester, setSemester] = useState(4)
  const [academicYear, setAcademicYear] = useState('2026/2027')
  const [savingProfile, setSavingProfile] = useState(false)

  const [dailyTarget, setDailyTarget] = useState(120)
  const [defaultTimer, setDefaultTimer] = useState(25)
  const [theme, setTheme] = useState('light')
  const [savingPrefs, setSavingPrefs] = useState(false)

  const [exporting, setExporting] = useState(false)
  const [importPreview, setImportPreview] = useState(null)
  const [importing, setImporting] = useState(false)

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
          applyTheme(nextTheme)
        }
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : t.settings.loadError)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [userId, t.settings.loadError])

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
      toast.success(t.settings.profileSaved)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.settings.profileError)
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
      applyTheme(saved.theme)
      toast.success(t.settings.prefsSaved)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.settings.prefsError)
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
      toast.success(t.settings.exported)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.settings.exportError)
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
      toast.error(t.settings.readError)
    }
    reader.readAsText(file)
  }

  async function handleConfirmImport() {
    if (!importPreview || !userId) return
    setImporting(true)
    try {
      await importUserData(userId, importPreview.payload)
      setImportPreview(null)
      toast.success(t.settings.imported)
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
        applyTheme(nextTheme)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.settings.importError)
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
      applyTheme('light')
      setResetModalOpen(false)
      setResetConfirmText('')
      toast.success(t.settings.resetDone)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.settings.resetError)
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.settings.title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t.settings.subtitle}</p>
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
          {t.settings.loading}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-line bg-surface p-5 space-y-4">
            <h2 className="text-base font-semibold text-ink">{t.settings.profileTitle}</h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label htmlFor="prof-name" className="block text-sm font-medium text-ink mb-1">
                  {t.settings.fullName}
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.settings.namePlaceholder}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prof-sem" className="block text-sm font-medium text-ink mb-1">
                    {t.settings.semester}
                  </label>
                  <input
                    id="prof-sem"
                    type="number"
                    min={1}
                    max={14}
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="prof-year" className="block text-sm font-medium text-ink mb-1">
                    {t.settings.academicYear}
                  </label>
                  <input
                    id="prof-year"
                    type="text"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="2026/2027"
                    className={inputCls}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 transition cursor-pointer"
              >
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {t.settings.saveProfile}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5 space-y-4">
            <h2 className="text-base font-semibold text-ink">{t.settings.prefsTitle}</h2>

            <div className="space-y-1.5 pb-1">
              <p className="text-sm font-medium text-ink">{t.settings.langLabel}</p>
              <p className="text-xs text-ink-muted">{t.settings.langDesc}</p>
              <div className="pt-1">
                <LanguageSwitch />
              </div>
            </div>

            <form onSubmit={handleSavePreferences} className="space-y-4 border-t border-line pt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pref-target" className="block text-sm font-medium text-ink mb-1">
                    {t.settings.dailyGoal}
                  </label>
                  <input
                    id="pref-target"
                    type="number"
                    min={15}
                    max={720}
                    value={dailyTarget}
                    onChange={(e) => setDailyTarget(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="pref-timer" className="block text-sm font-medium text-ink mb-1">
                    {t.settings.defaultTimer}
                  </label>
                  <input
                    id="pref-timer"
                    type="number"
                    min={5}
                    max={180}
                    value={defaultTimer}
                    onChange={(e) => setDefaultTimer(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-ink mb-2">{t.settings.theme}</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('light')
                      applyTheme('light')
                    }}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                      theme === 'light'
                        ? 'border-accent bg-accent-soft text-accent font-semibold'
                        : 'border-line bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Sun className="h-4 w-4" />
                    {t.settings.light}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('dark')
                      applyTheme('dark')
                    }}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                      theme === 'dark'
                        ? 'border-accent bg-accent-soft text-accent font-semibold'
                        : 'border-line bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Moon className="h-4 w-4" />
                    {t.settings.dark}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPrefs}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 transition cursor-pointer"
              >
                {savingPrefs ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {t.settings.savePrefs}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5 lg:col-span-2 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-ink">{t.settings.dataTitle}</h2>
              <p className="mt-1 text-sm text-ink-muted max-w-[65ch]">{t.settings.dataDesc}</p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 transition cursor-pointer"
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {t.settings.exportBtn}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-subtle transition cursor-pointer"
              >
                <Upload className="h-4 w-4 text-accent" />
                {t.settings.importBtn}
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
                className="inline-flex items-center gap-2 rounded-lg border border-bad-line bg-bad-bg px-4 py-2.5 text-sm font-medium text-bad-ink hover:opacity-90 transition cursor-pointer sm:ml-auto"
              >
                <RotateCcw className="h-4 w-4" />
                {t.settings.resetBtn}
              </button>
            </div>
          </section>
        </div>
      )}

      <Modal
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title={t.settings.importTitle}
        subtitle={importPreview?.fileName ?? ''}
      >
        {importPreview && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-lg bg-ok-bg px-3.5 py-2.5 text-sm text-ok-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{t.settings.importValid}</span>
            </div>

            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
              {Object.entries(importPreview.counts).map(([tableName, count]) => (
                <div key={tableName} className="bg-surface px-3 py-2.5">
                  <p className="text-xs text-ink-muted">{tableName}</p>
                  <p className="text-base font-semibold text-ink tabular-nums">{count}</p>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                disabled={importing}
                className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={importing}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                {t.settings.importNow}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title={t.settings.resetTitle}
        subtitle={t.settings.resetSub}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-ink-muted">{t.settings.resetDesc}</p>
          <div>
            <label htmlFor="reset-confirm" className="block text-sm font-medium text-ink mb-1">
              {t.settings.resetConfirmLabel}
            </label>
            <input
              id="reset-confirm"
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="RESET"
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              disabled={resetting}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              disabled={resetting || resetConfirmText.trim().toUpperCase() !== 'RESET'}
              className="inline-flex items-center gap-2 rounded-lg bg-[#B42318] px-4 py-2 text-sm font-semibold text-white hover:bg-[#912018] disabled:opacity-50 cursor-pointer"
            >
              {resetting && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.settings.resetNow}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default SettingsPage
