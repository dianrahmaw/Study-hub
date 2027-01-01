import { lazy, Suspense, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { AuthProvider } from './context/AuthContext'
import { SyncProvider } from './context/SyncContext'
import { ToastProvider } from './context/ToastContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Layout } from './components/Layout'
import { PageErrorBoundary } from './components/PageErrorBoundary'
import { useAuth } from './hooks/useAuth'
import { useHashRoute } from './hooks/useHashRoute'
import { fetchSettings } from './lib/api'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const CoursesPage = lazy(() => import('./pages/CoursesPage'))
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage'))
const TasksPage = lazy(() => import('./pages/TasksPage'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))
const StudyTrackerPage = lazy(() => import('./pages/StudyTrackerPage'))
const ProgressPage = lazy(() => import('./pages/ProgressPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function PageFallback() {
  return (
    <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-[#EAE3D9] bg-white px-4 py-12">
      <div className="flex items-center gap-2.5 text-sm text-[#8C7A6B]">
        <Loader2 className="h-4 w-4 animate-spin text-[#7A5C46]" />
        <span>Memuat halaman...</span>
      </div>
    </div>
  )
}

function AuthenticatedApp() {
  const { user } = useAuth()
  const { route, navigate } = useHashRoute()
  const userId = user?.id

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false
    fetchSettings(userId)
      .then((settings) => {
        if (cancelled || !settings?.theme) return
        document.documentElement.dataset.theme = settings.theme === 'dark' ? 'dark' : 'light'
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
        return <StudyTrackerPage />
      case 'progress':
        return <ProgressPage navigate={navigate} />
      case 'settings':
        return <SettingsPage />
      default:
        return <DashboardPage navigate={navigate} />
    }
  }

  const routeResetKey = `${route.page}:${route.params.courseId ?? ''}`

  return (
    <Layout currentPage={route.page} navigate={navigate}>
      <PageErrorBoundary resetKey={routeResetKey}>
        <Suspense fallback={<PageFallback />}>{renderPage()}</Suspense>
      </PageErrorBoundary>
    </Layout>
  )
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ProtectedRoute>
          <SyncProvider>
            <AuthenticatedApp />
          </SyncProvider>
        </ProtectedRoute>
      </ToastProvider>
    </AuthProvider>
  )
}

export default App
