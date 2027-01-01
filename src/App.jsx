import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { AuthProvider } from './context/AuthContext'
import { LanguageProvider } from './context/LanguageContext'
import { SyncProvider } from './context/SyncContext'
import { ToastProvider } from './context/ToastContext'
import { useLanguage } from './hooks/useLanguage'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Layout } from './components/Layout'
import { PageErrorBoundary } from './components/PageErrorBoundary'
import { StudyPrayerModal } from './components/StudyPrayerModal'
import { useAuth } from './hooks/useAuth'
import { useHashRoute } from './hooks/useHashRoute'
import { fetchSettings } from './lib/api'
import { applyTheme } from './lib/theme'

const PRAYER_SESSION_KEY = 'study-hub-prayer-before-shown'

function shouldShowBeforePrayer() {
  try {
    return !window.sessionStorage.getItem(PRAYER_SESSION_KEY)
  } catch {
    return true
  }
}

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const CoursesPage = lazy(() => import('./pages/CoursesPage'))
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage'))
const TasksPage = lazy(() => import('./pages/TasksPage'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))
const StudyTrackerPage = lazy(() => import('./pages/StudyTrackerPage'))
const ProgressPage = lazy(() => import('./pages/ProgressPage'))
const EnglishPage = lazy(() => import('./pages/EnglishPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function PageFallback() {
  const { t } = useLanguage()
  return (
    <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-line bg-surface px-4 py-12">
      <div className="flex items-center gap-2.5 text-sm text-ink-muted">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        <span>{t.common.loading}</span>
      </div>
    </div>
  )
}

function AuthenticatedApp() {
  const { user, signOut } = useAuth()
  const { route, navigate } = useHashRoute()
  const userId = user?.id
  const [prayerMode, setPrayerMode] = useState(() =>
    shouldShowBeforePrayer() ? 'before' : null,
  )

  useEffect(() => {
    try {
      window.sessionStorage.setItem(PRAYER_SESSION_KEY, '1')
    } catch {
      // Ignore storage errors
    }
  }, [])

  const openAfterPrayer = useCallback(() => setPrayerMode('after'), [])
  const closePrayer = useCallback(() => setPrayerMode(null), [])
  const handlePrayerSignOut = useCallback(() => {
    setPrayerMode(null)
    signOut()
  }, [signOut])

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false
    fetchSettings(userId)
      .then((settings) => {
        if (cancelled || !settings?.theme) return
        applyTheme(settings.theme)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [userId])

  function renderPage() {
    switch (route.page) {
      case 'dashboard':
        return <DashboardPage navigate={navigate} />
      case 'courses':
        return <CoursesPage navigate={navigate} />
      case 'course-detail':
        return (
          <CourseDetailPage
            courseId={route.params.courseId}
            initialTab={route.params.tab}
            navigate={navigate}
          />
        )
      case 'tasks':
        return (
          <TasksPage
            key={route.params.new ? 'new' : 'list'}
            openNewOnMount={route.params.new === '1'}
          />
        )
      case 'calendar':
        return <CalendarPage navigate={navigate} />
      case 'tracker':
        return <StudyTrackerPage onSessionSaved={openAfterPrayer} />
      case 'progress':
        return <ProgressPage navigate={navigate} />
      case 'english':
        return <EnglishPage />
      case 'settings':
        return <SettingsPage />
      default:
        return <DashboardPage navigate={navigate} />
    }
  }

  const routeResetKey = `${route.page}:${route.params.courseId ?? ''}`

  return (
    <Layout
      currentPage={route.page}
      navigate={navigate}
      onOpenAfterPrayer={openAfterPrayer}
    >
      <PageErrorBoundary resetKey={routeResetKey}>
        <Suspense fallback={<PageFallback />}>{renderPage()}</Suspense>
      </PageErrorBoundary>
      <StudyPrayerModal
        open={Boolean(prayerMode)}
        mode={prayerMode ?? 'before'}
        onClose={closePrayer}
        onSignOut={handlePrayerSignOut}
      />
    </Layout>
  )
}

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <ToastProvider>
          <ProtectedRoute>
            <SyncProvider>
              <AuthenticatedApp />
            </SyncProvider>
          </ProtectedRoute>
        </ToastProvider>
      </AuthProvider>
    </LanguageProvider>
  )
}

export default App
