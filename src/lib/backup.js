import { supabase } from './supabase'

export const BACKUP_SCHEMA_VERSION = '3.0'
export const BACKUP_APP_ID = 'study-hub'

const ARRAY_TABLES = [
  'courses',
  'topics',
  'notes',
  'resources',
  'tasks',
  'calendar_events',
  'study_sessions',
]

function ensureClient() {
  if (!supabase) {
    throw new Error('Supabase belum terkonfigurasi.')
  }
  return supabase
}

export async function exportAllUserData(userId) {
  const client = ensureClient()

  const [
    profilesRes,
    settingsRes,
    coursesRes,
    topicsRes,
    notesRes,
    resourcesRes,
    tasksRes,
    eventsRes,
    sessionsRes,
  ] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client.from('settings').select('*').eq('user_id', userId).maybeSingle(),
    client.from('courses').select('*').eq('user_id', userId).order('sort_order'),
    client.from('topics').select('*').eq('user_id', userId).order('sort_order'),
    client.from('notes').select('*').eq('user_id', userId),
    client.from('resources').select('*').eq('user_id', userId),
    client.from('tasks').select('*').eq('user_id', userId),
    client.from('calendar_events').select('*').eq('user_id', userId),
    client.from('study_sessions').select('*').eq('user_id', userId),
  ])

  const responses = [
    profilesRes,
    settingsRes,
    coursesRes,
    topicsRes,
    notesRes,
    resourcesRes,
    tasksRes,
    eventsRes,
    sessionsRes,
  ]
  const failed = responses.find((res) => res.error)
  if (failed?.error) throw failed.error

  return {
    app: BACKUP_APP_ID,
    schema_version: BACKUP_SCHEMA_VERSION,
    exported_at: new Date().toISOString(),
    data: {
      profiles: profilesRes.data ? [profilesRes.data] : [],
      settings: settingsRes.data ? [settingsRes.data] : [],
      courses: coursesRes.data ?? [],
      topics: topicsRes.data ?? [],
      notes: notesRes.data ?? [],
      resources: resourcesRes.data ?? [],
      tasks: tasksRes.data ?? [],
      calendar_events: eventsRes.data ?? [],
      study_sessions: sessionsRes.data ?? [],
    },
  }
}

export function downloadBackupJson(backupObject) {
  const datePart = new Date().toISOString().slice(0, 10)
  const blob = new Blob([JSON.stringify(backupObject, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `study-hub-backup-${datePart}.json`
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function parseAndValidateBackup(rawText) {
  let parsed
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return { valid: false, error: 'File JSON tidak valid atau rusak.' }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Format root JSON harus berupa objek.' }
  }

  if (parsed.schema_version !== BACKUP_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `Versi schema tidak didukung (${String(parsed.schema_version ?? 'kosong')}). Diperlukan versi ${BACKUP_SCHEMA_VERSION}.`,
    }
  }

  if (!parsed.data || typeof parsed.data !== 'object') {
    return { valid: false, error: 'Bagian "data" tidak ditemukan pada file backup.' }
  }

  for (const key of ['profiles', 'settings', ...ARRAY_TABLES]) {
    if (key in parsed.data && !Array.isArray(parsed.data[key])) {
      return { valid: false, error: `Bagian "${key}" harus berupa array.` }
    }
  }

  const data = parsed.data
  const counts = {
    profiles: (data.profiles ?? []).length,
    settings: (data.settings ?? []).length,
    courses: (data.courses ?? []).length,
    topics: (data.topics ?? []).length,
    notes: (data.notes ?? []).length,
    resources: (data.resources ?? []).length,
    tasks: (data.tasks ?? []).length,
    calendar_events: (data.calendar_events ?? []).length,
    study_sessions: (data.study_sessions ?? []).length,
  }

  return {
    valid: true,
    error: null,
    payload: parsed,
    counts,
  }
}

/**
 * Safely imports backup data WITHOUT deleting existing records first.
 * Re-scopes every record to the signed-in userId so RLS always passes,
 * and avoids duplicates using unique conflict targets.
 */
export async function importUserData(userId, backupPayload) {
  const client = ensureClient()
  const d = backupPayload.data

  // 1. Profile
  if ((d.profiles ?? []).length > 0) {
    const p = d.profiles[0]
    const { error } = await client.from('profiles').upsert(
      {
        id: userId,
        full_name: String(p.full_name ?? ''),
        semester: Number(p.semester ?? 4),
        academic_year: String(p.academic_year ?? '2026/2027'),
      },
      { onConflict: 'id' },
    )
    if (error) throw error
  }

  // 2. Settings
  if ((d.settings ?? []).length > 0) {
    const s = d.settings[0]
    const { error } = await client.from('settings').upsert(
      {
        user_id: userId,
        daily_study_target: Number(s.daily_study_target ?? 120),
        default_timer: Number(s.default_timer ?? 25),
        theme: s.theme === 'dark' ? 'dark' : 'light',
      },
      { onConflict: 'user_id' },
    )
    if (error) throw error
  }

  // 3. Courses (preserve code mapping to avoid duplicate codes)
  const courseIdMap = new Map()
  if ((d.courses ?? []).length > 0) {
    const rows = d.courses.map((c) => ({
      user_id: userId,
      code: String(c.code).trim().toUpperCase(),
      name: String(c.name).trim(),
      credits: Number(c.credits ?? 3),
      sort_order: Number(c.sort_order ?? 0),
    }))
    const { data: upsertedCourses, error } = await client
      .from('courses')
      .upsert(rows, { onConflict: 'user_id,code' })
      .select('id, code')
    if (error) throw error

    const byCode = new Map((upsertedCourses ?? []).map((c) => [c.code, c.id]))
    for (const original of d.courses) {
      const code = String(original.code).trim().toUpperCase()
      const mappedId = byCode.get(code)
      if (original.id && mappedId) {
        courseIdMap.set(original.id, mappedId)
      }
    }
  }

  // 4. Topics (map course_id, deduplicate on course_id,level,title)
  const topicIdMap = new Map()
  if ((d.topics ?? []).length > 0) {
    const rows = d.topics
      .map((t) => {
        const mappedCourseId = courseIdMap.get(t.course_id)
        if (!mappedCourseId) return null
        return {
          originalId: t.id,
          row: {
            user_id: userId,
            course_id: mappedCourseId,
            title: String(t.title).trim(),
            description: String(t.description ?? ''),
            level: t.level,
            priority: t.priority ?? 'important',
            status: t.status ?? 'not_started',
            sort_order: Number(t.sort_order ?? 0),
          },
        }
      })
      .filter(Boolean)

    if (rows.length > 0) {
      const { data: upsertedTopics, error } = await client
        .from('topics')
        .upsert(
          rows.map((item) => item.row),
          { onConflict: 'course_id,level,title' },
        )
        .select('id, course_id, level, title')
      if (error) throw error

      const topicKeyMap = new Map(
        (upsertedTopics ?? []).map((t) => [`${t.course_id}::${t.level}::${t.title}`, t.id]),
      )
      for (const item of rows) {
        const key = `${item.row.course_id}::${item.row.level}::${item.row.title}`
        const mappedId = topicKeyMap.get(key)
        if (item.originalId && mappedId) {
          topicIdMap.set(item.originalId, mappedId)
        }
      }
    }
  }

  // 5. Notes
  if ((d.notes ?? []).length > 0) {
    const rows = d.notes
      .map((n) => {
        const mappedCourseId = courseIdMap.get(n.course_id)
        if (!mappedCourseId) return null
        return {
          user_id: userId,
          course_id: mappedCourseId,
          content: String(n.content ?? ''),
        }
      })
      .filter(Boolean)

    if (rows.length > 0) {
      const { error } = await client
        .from('notes')
        .upsert(rows, { onConflict: 'user_id,course_id' })
      if (error) throw error
    }
  }

  // 6. Resources (skip invalid URLs, upsert by id to avoid dupes on re-import)
  if ((d.resources ?? []).length > 0) {
    const rows = d.resources
      .filter((r) => /^https?:\/\//i.test(String(r.url ?? '')))
      .map((r) => {
        const mappedCourseId = courseIdMap.get(r.course_id)
        if (!mappedCourseId) return null
        return {
          id: r.id,
          user_id: userId,
          course_id: mappedCourseId,
          title: String(r.title ?? 'Resource').trim(),
          url: String(r.url).trim(),
          category: r.category ?? 'other',
        }
      })
      .filter(Boolean)

    if (rows.length > 0) {
      const { error } = await client
        .from('resources')
        .upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
      if (error) throw error
    }
  }

  // 7. Tasks (Postgres trigger auto-syncs deadline calendar events!)
  const importedTaskIds = new Set()
  if ((d.tasks ?? []).length > 0) {
    const rows = d.tasks.map((t) => ({
      id: t.id,
      user_id: userId,
      course_id: t.course_id ? (courseIdMap.get(t.course_id) ?? null) : null,
      title: String(t.title ?? 'Tugas').trim(),
      description: String(t.description ?? ''),
      category: t.category ?? 'assignment',
      priority: t.priority ?? 'medium',
      status: t.status ?? 'todo',
      deadline: t.deadline ? String(t.deadline).slice(0, 10) : null,
    }))
    const { error } = await client
      .from('tasks')
      .upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
    if (error) throw error
    for (const t of d.tasks) {
      if (t.id) importedTaskIds.add(t.id)
    }
  }

  // 8. Standalone calendar events (skip task-linked ones since trigger creates them)
  if ((d.calendar_events ?? []).length > 0) {
    const rows = d.calendar_events
      .filter((e) => !e.linked_task_id || !importedTaskIds.has(e.linked_task_id))
      .map((e) => ({
        id: e.id,
        user_id: userId,
        title: String(e.title ?? 'Event').trim(),
        description: String(e.description ?? ''),
        category: e.category ?? 'other',
        event_date: String(e.event_date).slice(0, 10),
        start_time: e.start_time || null,
        end_time: e.end_time || null,
        linked_task_id: null,
      }))

    if (rows.length > 0) {
      const { error } = await client
        .from('calendar_events')
        .upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
      if (error) throw error
    }
  }

  // 9. Study sessions
  if ((d.study_sessions ?? []).length > 0) {
    const rows = d.study_sessions
      .filter((s) => Number(s.duration_seconds) > 0 && s.started_at && s.finished_at)
      .map((s) => ({
        id: s.id,
        user_id: userId,
        course_id: s.course_id ? (courseIdMap.get(s.course_id) ?? null) : null,
        topic_id: s.topic_id ? (topicIdMap.get(s.topic_id) ?? null) : null,
        duration_seconds: Math.round(Number(s.duration_seconds)),
        started_at: s.started_at,
        finished_at: s.finished_at,
        notes: String(s.notes ?? ''),
      }))

    if (rows.length > 0) {
      const { error } = await client
        .from('study_sessions')
        .upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
      if (error) throw error
    }
  }
}

export async function resetUserData(userId) {
  const client = ensureClient()

  // Delete child/academic tables in safe order
  const tablesToClear = [
    'study_sessions',
    'calendar_events',
    'tasks',
    'resources',
    'notes',
    'topics',
    'courses',
  ]

  for (const table of tablesToClear) {
    const { error } = await client.from(table).delete().eq('user_id', userId)
    if (error) throw error
  }

  // Reset settings to defaults
  const { error: settingsError } = await client.from('settings').upsert(
    {
      user_id: userId,
      daily_study_target: 120,
      default_timer: 25,
      theme: 'light',
    },
    { onConflict: 'user_id' },
  )
  if (settingsError) throw settingsError
}
