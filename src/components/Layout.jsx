import { useState } from 'react'
import {
  BarChart3,
  BookOpen,
  BookOpenCheck,
  CalendarDays,
  CheckSquare,
  Clock,
  CloudOff,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useLanguage } from '../hooks/useLanguage'
import { useSync } from '../hooks/useSync'
import { LanguageSwitch } from './LanguageSwitch'
import { SyncIndicator } from './SyncIndicator'

const NAV_ITEMS = [
  { id: 'dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'tasks', icon: CheckSquare, path: '/tasks' },
  { id: 'tracker', icon: Clock, path: '/tracker' },
  { id: 'courses', icon: BookOpen, path: '/courses' },
  { id: 'calendar', icon: CalendarDays, path: '/calendar' },
  { id: 'english', icon: Languages, path: '/english' },
  { id: 'progress', icon: BarChart3, path: '/progress' },
  { id: 'settings', icon: Settings, path: '/settings' },
]

const MOBILE_PRIMARY_IDS = ['dashboard', 'tasks', 'tracker', 'courses']

export function Layout({
  currentPage,
  navigate,
  onOpenAfterPrayer,
  children,
}) {
  const { user, signOut } = useAuth()
  const { t } = useLanguage()
  const { isOnline } = useSync()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const activeNavId = currentPage === 'course-detail' ? 'courses' : currentPage
  const activeNavLabel = t.nav[activeNavId] ?? 'Study Hub'

  function handleNavigate(path) {
    setMobileMenuOpen(false)
    navigate(path)
  }

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink flex">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:sticky md:top-0 md:h-[100dvh] shrink-0 border-r border-line bg-surface transition-[width] duration-200 ${
          sidebarCollapsed ? 'md:w-[74px]' : 'md:w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-line px-4">
          <button
            type="button"
            onClick={() => handleNavigate('/dashboard')}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-ink">
              <BookOpen className="h-4 w-4" />
            </div>
            {!sidebarCollapsed && (
              <span className="truncate text-base font-semibold tracking-tight text-ink">
                Study Hub
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink transition cursor-pointer shrink-0"
            title={sidebarCollapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
            aria-label={sidebarCollapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label={t.nav.menu}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const label = t.nav[item.id]
            const isActive = activeNavId === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.path)}
                title={sidebarCollapsed ? label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                } ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                {!sidebarCollapsed && <span className="truncate">{label}</span>}
              </button>
            )
          })}
        </nav>

        <div className="border-t border-line p-3 space-y-2.5">
          <div className={`flex items-center gap-2 ${sidebarCollapsed ? 'flex-col' : 'justify-between px-1'}`}>
            <SyncIndicator compact={sidebarCollapsed} />
            <LanguageSwitch compact />
          </div>
          {!sidebarCollapsed && (
            <div className="px-2">
              <p className="truncate text-xs font-semibold text-ink">
                {user?.user_metadata?.full_name || user?.email?.split('@')[0] || t.common.personalAccount}
              </p>
              <p className="truncate text-xs text-ink-muted">{user?.email}</p>
            </div>
          )}
          {onOpenAfterPrayer && (
            <button
              type="button"
              onClick={onOpenAfterPrayer}
              title={sidebarCollapsed ? t.prayer.endStudyBtn : undefined}
              className={`w-full flex items-center gap-2.5 rounded-lg border border-line bg-accent-soft px-3 py-2 text-sm font-medium text-accent hover:opacity-90 transition cursor-pointer ${
                sidebarCollapsed ? 'justify-center px-2' : ''
              }`}
            >
              <BookOpenCheck className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">{t.prayer.endStudyBtn}</span>}
            </button>
          )}
          <button
            type="button"
            onClick={signOut}
            title={sidebarCollapsed ? t.common.signOut : undefined}
            className={`w-full flex items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-muted hover:bg-bad-bg hover:text-bad-ink hover:border-bad-line transition cursor-pointer ${
              sidebarCollapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>{t.common.signOut}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md pt-safe md:hidden">
          <div className="flex h-13 items-center justify-between px-4">
            <button
              type="button"
              onClick={() => handleNavigate('/dashboard')}
              className="flex items-center gap-2.5 cursor-pointer min-w-0"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-ink">
                <BookOpen className="h-3.5 w-3.5" />
              </div>
              <span className="truncate text-[15px] font-semibold tracking-tight text-ink">
                {activeNavId === 'dashboard' ? 'Study Hub' : activeNavLabel}
              </span>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              <LanguageSwitch compact />
              <SyncIndicator compact />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                aria-label={t.nav.openMenu}
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-mobile-nav md:px-8 md:py-8 md:pb-12">
          {!isOnline && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-bad-line bg-bad-bg px-4 py-3 text-xs font-medium text-bad-ink"
            >
              <CloudOff className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{t.common.offlineBanner}</span>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label={t.nav.menu}
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid grid-cols-5 h-[60px] items-center px-1">
          {MOBILE_PRIMARY_IDS.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)
            const Icon = item.icon
            const label = t.nav[item.id]
            const isActive = activeNavId === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.path)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs transition cursor-pointer ${
                  isActive ? 'text-accent font-semibold' : 'text-ink-muted font-medium'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.75} />
                <span className="truncate max-w-[68px]">{label}</span>
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs transition cursor-pointer ${
              !MOBILE_PRIMARY_IDS.includes(activeNavId)
                ? 'text-accent font-semibold'
                : 'text-ink-muted font-medium'
            }`}
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} />
            <span>{t.nav.more}</span>
          </button>
        </div>
      </nav>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 md:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false)
          }}
        >
          <div className="flex h-full w-72 max-w-[84vw] flex-col border-l border-line bg-surface pt-safe pb-safe">
            <div className="flex h-13 items-center justify-between border-b border-line px-4">
              <span className="text-[15px] font-semibold text-ink">{t.nav.menu}</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle cursor-pointer"
                aria-label={t.nav.closeMenu}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const label = t.nav[item.id]
                const isActive = activeNavId === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.path)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition cursor-pointer ${
                      isActive
                        ? 'bg-accent-soft text-accent font-semibold'
                        : 'text-ink hover:bg-surface-subtle'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                    <span>{label}</span>
                  </button>
                )
              })}
            </nav>
            <div className="border-t border-line p-4 space-y-3">
              <LanguageSwitch />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {user?.user_metadata?.full_name || user?.email?.split('@')[0] || t.common.personalAccount}
                  </p>
                  <p className="truncate text-xs text-ink-muted">{user?.email}</p>
                </div>
                <SyncIndicator />
              </div>
              {onOpenAfterPrayer && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    onOpenAfterPrayer()
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-lg bg-accent-soft px-3 py-2.5 text-sm font-semibold text-accent hover:opacity-90 transition cursor-pointer"
                >
                  <BookOpenCheck className="h-4 w-4" />
                  {t.prayer.endStudyBtn}
                </button>
              )}
              <button
                type="button"
                onClick={signOut}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-line px-3 py-2.5 text-sm font-medium text-bad-ink hover:bg-bad-bg transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                {t.common.signOut}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Layout
