import { useState } from 'react'
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock,
  CloudOff,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useSync } from '../hooks/useSync'
import { SyncIndicator } from './SyncIndicator'

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'courses', label: 'My Courses', icon: BookOpen, path: '/courses' },
  { id: 'tasks', label: 'Task Manager', icon: CheckSquare, path: '/tasks' },
  { id: 'calendar', label: 'Academic Calendar', icon: CalendarDays, path: '/calendar' },
  { id: 'tracker', label: 'Study Tracker', icon: Clock, path: '/tracker' },
  { id: 'progress', label: 'My Progress', icon: BarChart3, path: '/progress' },
  { id: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
]

const MOBILE_PRIMARY_IDS = new Set(['dashboard', 'courses', 'tasks', 'calendar'])

export function Layout({ currentPage, navigate, children }) {
  const { user, signOut } = useAuth()
  const { isOnline } = useSync()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const activeNavId = currentPage === 'course-detail' ? 'courses' : currentPage

  function handleNavigate(path) {
    setMobileMenuOpen(false)
    navigate(path)
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#3B2F2F] flex">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:sticky md:top-0 md:h-screen shrink-0 border-r border-[#EAE3D9] bg-white transition-[width] duration-200 ${
          sidebarCollapsed ? 'md:w-[76px]' : 'md:w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-[#EAE3D9] px-4">
          <button
            type="button"
            onClick={() => handleNavigate('/dashboard')}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAE3D9] bg-[#FAF8F5] text-[#7A5C46]">
              <BookOpen className="h-4 w-4" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#3B2F2F]">Study Hub</p>
                <p className="truncate text-[11px] text-[#8C7A6B]">Semester 4 • V3</p>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#FAF8F5] hover:text-[#3B2F2F] transition cursor-pointer shrink-0"
            title={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeNavId === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.path)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-[#FAF8F5] text-[#7A5C46] border border-[#EAE3D9]'
                    : 'text-[#8C7A6B] border border-transparent hover:bg-[#FAF8F5]/70 hover:text-[#3B2F2F]'
                } ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            )
          })}
        </nav>

        <div className="border-t border-[#EAE3D9] p-3 space-y-2">
          <div className={`flex ${sidebarCollapsed ? 'justify-center' : 'justify-start px-1'}`}>
            <SyncIndicator compact={sidebarCollapsed} />
          </div>
          {!sidebarCollapsed && (
            <div className="rounded-xl bg-[#FAF8F5] px-3 py-2">
              <p className="truncate text-xs font-medium text-[#3B2F2F]">
                {user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Akun Pribadi'}
              </p>
              <p className="truncate text-[11px] text-[#8C7A6B]">{user?.email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={signOut}
            title={sidebarCollapsed ? 'Keluar' : undefined}
            className={`w-full flex items-center gap-2.5 rounded-xl border border-[#EAE3D9] px-3 py-2 text-sm font-medium text-[#3B2F2F] hover:bg-[#F5E1DA]/60 hover:text-[#8A422D] hover:border-[#E6C6BB] transition cursor-pointer ${
              sidebarCollapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#EAE3D9] bg-white px-4 md:hidden">
          <button
            type="button"
            onClick={() => handleNavigate('/dashboard')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE3D9] bg-[#FAF8F5] text-[#7A5C46]">
              <BookOpen className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-[#3B2F2F]">Study Hub</span>
          </button>
          <div className="flex items-center gap-2">
            <SyncIndicator />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#EAE3D9] bg-[#FAF8F5] p-2 text-[#3B2F2F] cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 md:px-6 md:pb-8 lg:px-8">
          {!isOnline && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-xl border border-[#E6C6BB] bg-[#F5E1DA] px-4 py-2.5 text-xs font-medium text-[#8A422D]"
            >
              <CloudOff className="h-4 w-4 shrink-0" />
              <span>
                Anda sedang offline. Perubahan tidak dapat disimpan ke Supabase hingga koneksi
                internet kembali.
              </span>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-center justify-around border-t border-[#EAE3D9] bg-white px-1 md:hidden"
      >
        {NAV_ITEMS.filter((item) => MOBILE_PRIMARY_IDS.has(item.id)).map((item) => {
          const Icon = item.icon
          const isActive = activeNavId === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.path)}
              className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition cursor-pointer ${
                isActive ? 'text-[#7A5C46]' : 'text-[#8C7A6B]'
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? 'stroke-[2.5]' : ''}`} />
              <span className="truncate max-w-[70px]">
                {item.id === 'dashboard'
                  ? 'Home'
                  : item.id === 'courses'
                    ? 'Courses'
                    : item.id === 'tasks'
                      ? 'Tasks'
                      : 'Calendar'}
              </span>
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition cursor-pointer ${
            !MOBILE_PRIMARY_IDS.has(activeNavId) ? 'text-[#7A5C46]' : 'text-[#8C7A6B]'
          }`}
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#3B2F2F]/30 md:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false)
          }}
        >
          <div className="flex h-full w-72 max-w-[85vw] flex-col border-l border-[#EAE3D9] bg-white shadow-lg">
            <div className="flex h-14 items-center justify-between border-b border-[#EAE3D9] px-4">
              <span className="text-sm font-bold text-[#3B2F2F]">Menu Study Hub</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#8C7A6B] hover:bg-[#FAF8F5] cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const isActive = activeNavId === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.path)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                      isActive
                        ? 'bg-[#FAF8F5] text-[#7A5C46] border border-[#EAE3D9]'
                        : 'text-[#8C7A6B] border border-transparent hover:bg-[#FAF8F5]/70'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </nav>
            <div className="border-t border-[#EAE3D9] p-4 space-y-2.5">
              <div className="rounded-xl bg-[#FAF8F5] px-3 py-2">
                <p className="truncate text-xs font-medium text-[#3B2F2F]">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#EAE3D9] px-3 py-2.5 text-sm font-medium text-[#8A422D] hover:bg-[#F5E1DA]/50 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Layout
