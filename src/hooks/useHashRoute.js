import { useCallback, useEffect, useState } from 'react'

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim()
  if (!raw) return { page: 'dashboard', params: {} }

  const segments = raw.split('?')[0].split('/').filter(Boolean)
  const search = raw.includes('?') ? new URLSearchParams(raw.split('?')[1]) : new URLSearchParams()

  if (segments[0] === 'courses' && segments[1]) {
    return {
      page: 'course-detail',
      params: { courseId: segments[1], tab: search.get('tab') || 'roadmap' },
    }
  }

  const validPages = new Set([
    'dashboard',
    'courses',
    'tasks',
    'calendar',
    'tracker',
    'progress',
    'settings',
    'english',
  ])

  const page = validPages.has(segments[0]) ? segments[0] : 'dashboard'
  return {
    page,
    params: Object.fromEntries(search.entries()),
  }
}

export function useHashRoute() {
  const [route, setRoute] = useState(parseHash)

  useEffect(() => {
    const handleHashChange = () => setRoute(parseHash())
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const navigate = useCallback((path) => {
    const normalized = path.startsWith('#') ? path : `#/${path.replace(/^\/+/, '')}`
    if (window.location.hash === normalized) {
      setRoute(parseHash())
    } else {
      window.location.hash = normalized
    }
  }, [])

  return { route, navigate }
}
