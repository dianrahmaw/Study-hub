export function getGreetingByHour(date = new Date(), lang = 'en') {
  const hour = date.getHours()
  if (lang === 'id') {
    if (hour < 11) return 'Selamat pagi'
    if (hour < 15) return 'Selamat siang'
    if (hour < 18) return 'Selamat sore'
    return 'Selamat malam'
  }
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function getLocale(lang) {
  return lang === 'id' ? 'id-ID' : 'en-US'
}

export function formatLongDate(date = new Date(), lang = 'en') {
  return new Intl.DateTimeFormat(getLocale(lang), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function formatShortDate(dateString, lang = 'en') {
  if (!dateString) return lang === 'id' ? 'Tanpa deadline' : 'No deadline'
  const date = parseLocalDate(dateString)
  if (!date) return dateString
  return new Intl.DateTimeFormat(getLocale(lang), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatDateTime(isoString, lang = 'en') {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(getLocale(lang), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatDuration(totalSeconds = 0, lang = 'en') {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const hUnit = lang === 'id' ? 'j' : 'h'

  if (hours === 0 && minutes === 0) return '0m'
  if (hours === 0) return `${minutes}m`
  if (minutes === 0) return `${hours}${hUnit}`
  return `${hours}${hUnit} ${minutes}m`
}

export function parseLocalDate(dateString) {
  if (!dateString || typeof dateString !== 'string') return null
  const parts = dateString.slice(0, 10).split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const [year, month, day] = parts
  return new Date(year, month - 1, day)
}

export function getTodayLocalDate() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export function toLocalDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatClockTimer(totalSeconds = 0) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`
  }
  return `${mm}:${ss}`
}

export function formatTimeRange(startTime, endTime) {
  if (!startTime) return ''
  const start = startTime.slice(0, 5)
  if (!endTime) return start
  return `${start}–${endTime.slice(0, 5)}`
}

export function getDeadlineInfo(deadline, status, lang = 'en') {
  const isId = lang === 'id'
  if (status === 'completed') {
    return {
      key: 'completed',
      label: isId ? 'Selesai' : 'Completed',
      daysDiff: null,
      isOverdue: false,
    }
  }
  if (!deadline) {
    return {
      key: 'none',
      label: isId ? 'Tanpa deadline' : 'No deadline',
      daysDiff: null,
      isOverdue: false,
    }
  }

  const target = parseLocalDate(deadline)
  if (!target) {
    return {
      key: 'none',
      label: isId ? 'Tanpa deadline' : 'No deadline',
      daysDiff: null,
      isOverdue: false,
    }
  }

  const today = getTodayLocalDate()
  const msPerDay = 24 * 60 * 60 * 1000
  const daysDiff = Math.round((target.getTime() - today.getTime()) / msPerDay)

  if (daysDiff < 0) {
    const overdueDays = Math.abs(daysDiff)
    return {
      key: 'overdue',
      label: isId ? `Telat ${overdueDays} hari` : `${overdueDays}d overdue`,
      daysDiff,
      isOverdue: true,
    }
  }
  if (daysDiff === 0) {
    return {
      key: 'today',
      label: isId ? 'Hari ini' : 'Due today',
      daysDiff: 0,
      isOverdue: false,
    }
  }
  if (daysDiff === 1) {
    return {
      key: 'tomorrow',
      label: isId ? 'Besok' : 'Due tomorrow',
      daysDiff: 1,
      isOverdue: false,
    }
  }
  return {
    key: 'upcoming',
    label: isId ? `${daysDiff} hari lagi` : `In ${daysDiff} days`,
    daysDiff,
    isOverdue: false,
  }
}

// Rule: ONLY topics with status === 'understood' count as completed
export function calculateTopicStats(topics = []) {
  const total = topics.length
  const completed = topics.filter((t) => t.status === 'understood').length
  const inProgress = topics.filter((t) => t.status === 'in_progress').length
  const needsReview = topics.filter((t) => t.status === 'needs_review').length
  const notStarted = topics.filter((t) => t.status === 'not_started').length
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100)

  return {
    total,
    completed,
    inProgress,
    needsReview,
    notStarted,
    percentage,
  }
}

export function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}
