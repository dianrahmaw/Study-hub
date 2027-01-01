import { STARTER_COURSES, STARTER_TOPICS } from './constants'
import { supabase } from './supabase'

function ensureClient() {
  if (!supabase) {
    throw new Error('Supabase belum terkonfigurasi. Periksa file .env.local.')
  }
  return supabase
}

// ----------------------------------------------------------------------------
// PROFILE
// ----------------------------------------------------------------------------
export async function fetchProfile(userId) {
  const client = ensureClient()
  const { data, error } = await client
    .from('profiles')
    .select('id, full_name, semester, academic_year, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function updateProfile(userId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('profiles')
    .upsert(
      {
        id: userId,
        full_name: (payload.full_name ?? '').trim(),
        semester: Math.max(1, Math.min(14, Number(payload.semester) || 4)),
        academic_year: (payload.academic_year ?? '2026/2027').trim(),
      },
      { onConflict: 'id' },
    )
    .select('id, full_name, semester, academic_year, created_at, updated_at')
    .single()

  if (error) throw error
  return data
}

// ----------------------------------------------------------------------------
// COURSES
// ----------------------------------------------------------------------------
export async function fetchCourses() {
  const client = ensureClient()
  const { data, error } = await client
    .from('courses')
    .select('id, user_id, code, name, credits, sort_order, created_at, updated_at')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function createCourse(userId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('courses')
    .insert({
      user_id: userId,
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
      credits: Number(payload.credits),
      sort_order: Number(payload.sort_order ?? 0),
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateCourse(courseId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('courses')
    .update({
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
      credits: Number(payload.credits),
      sort_order: Number(payload.sort_order ?? 0),
    })
    .eq('id', courseId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteCourse(courseId) {
  const client = ensureClient()
  const { error } = await client.from('courses').delete().eq('id', courseId)
  if (error) throw error
}

// Idempotent starter seed for 8 courses (21 SKS) + initial topics
export async function seedStarterCoursesForUser(userId) {
  const client = ensureClient()

  const coursesPayload = STARTER_COURSES.map((course) => ({
    user_id: userId,
    ...course,
  }))

  const { error: courseError } = await client
    .from('courses')
    .upsert(coursesPayload, { onConflict: 'user_id,code', ignoreDuplicates: true })

  if (courseError) throw courseError

  const allCourses = await fetchCourses()
  const courseByCode = new Map(allCourses.map((c) => [c.code, c]))

  const notesPayload = allCourses.map((c) => ({
    user_id: userId,
    course_id: c.id,
    content: '',
  }))

  if (notesPayload.length > 0) {
    const { error: noteError } = await client
      .from('notes')
      .upsert(notesPayload, { onConflict: 'user_id,course_id', ignoreDuplicates: true })
    if (noteError) throw noteError
  }

  const topicsPayload = []
  for (const [code, topicList] of Object.entries(STARTER_TOPICS)) {
    const course = courseByCode.get(code)
    if (!course) continue
    for (const topic of topicList) {
      topicsPayload.push({
        user_id: userId,
        course_id: course.id,
        title: topic.title,
        description: topic.description,
        level: topic.level,
        priority: topic.priority,
        status: 'not_started',
        sort_order: topic.sort_order,
      })
    }
  }

  if (topicsPayload.length > 0) {
    const { error: topicError } = await client
      .from('topics')
      .upsert(topicsPayload, { onConflict: 'course_id,level,title', ignoreDuplicates: true })
    if (topicError) throw topicError
  }

  return allCourses
}

// ----------------------------------------------------------------------------
// TOPICS
// ----------------------------------------------------------------------------
export async function fetchAllTopics() {
  const client = ensureClient()
  const { data, error } = await client
    .from('topics')
    .select('id, user_id, course_id, title, description, level, priority, status, sort_order, created_at, updated_at')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function fetchTopicsByCourse(courseId) {
  const client = ensureClient()
  const { data, error } = await client
    .from('topics')
    .select('id, user_id, course_id, title, description, level, priority, status, sort_order, created_at, updated_at')
    .eq('course_id', courseId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function createTopic(userId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('topics')
    .insert({
      user_id: userId,
      course_id: payload.course_id,
      title: payload.title.trim(),
      description: (payload.description ?? '').trim(),
      level: payload.level,
      priority: payload.priority,
      status: payload.status ?? 'not_started',
      sort_order: Number(payload.sort_order ?? 0),
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateTopic(topicId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('topics')
    .update(payload)
    .eq('id', topicId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteTopic(topicId) {
  const client = ensureClient()
  const { error } = await client.from('topics').delete().eq('id', topicId)
  if (error) throw error
}

// ----------------------------------------------------------------------------
// NOTES (1 per course per user, auto-saved)
// ----------------------------------------------------------------------------
export async function fetchCourseNote(userId, courseId) {
  const client = ensureClient()
  const { data, error } = await client
    .from('notes')
    .select('id, user_id, course_id, content, updated_at')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function upsertCourseNote(userId, courseId, content) {
  const client = ensureClient()
  const { data, error } = await client
    .from('notes')
    .upsert(
      {
        user_id: userId,
        course_id: courseId,
        content,
      },
      { onConflict: 'user_id,course_id' },
    )
    .select()
    .single()

  if (error) throw error
  return data
}

// ----------------------------------------------------------------------------
// RESOURCES
// ----------------------------------------------------------------------------
export async function fetchResourcesByCourse(courseId) {
  const client = ensureClient()
  const { data, error } = await client
    .from('resources')
    .select('id, user_id, course_id, title, url, category, created_at, updated_at')
    .eq('course_id', courseId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data ?? []
}

export async function createResource(userId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('resources')
    .insert({
      user_id: userId,
      course_id: payload.course_id,
      title: payload.title.trim(),
      url: payload.url.trim(),
      category: payload.category,
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateResource(resourceId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('resources')
    .update({
      title: payload.title.trim(),
      url: payload.url.trim(),
      category: payload.category,
    })
    .eq('id', resourceId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteResource(resourceId) {
  const client = ensureClient()
  const { error } = await client.from('resources').delete().eq('id', resourceId)
  if (error) throw error
}

// ----------------------------------------------------------------------------
// TASKS
// ----------------------------------------------------------------------------
export async function fetchTasks() {
  const client = ensureClient()
  const { data, error } = await client
    .from('tasks')
    .select(
      'id, user_id, course_id, title, description, category, priority, status, deadline, created_at, updated_at, courses(id, code, name)',
    )
    .order('deadline', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })

  if (error) throw error
  return data ?? []
}

export async function createTask(userId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('tasks')
    .insert({
      user_id: userId,
      course_id: payload.course_id || null,
      title: payload.title.trim(),
      description: (payload.description ?? '').trim(),
      category: payload.category,
      priority: payload.priority,
      status: payload.status ?? 'todo',
      deadline: payload.deadline || null,
    })
    .select(
      'id, user_id, course_id, title, description, category, priority, status, deadline, created_at, updated_at, courses(id, code, name)',
    )
    .single()

  if (error) throw error
  return data
}

export async function updateTask(taskId, payload) {
  const client = ensureClient()
  const updateBody = { ...payload }
  if ('course_id' in updateBody) updateBody.course_id = updateBody.course_id || null
  if ('deadline' in updateBody) updateBody.deadline = updateBody.deadline || null
  if ('title' in updateBody && typeof updateBody.title === 'string') {
    updateBody.title = updateBody.title.trim()
  }
  if ('description' in updateBody && typeof updateBody.description === 'string') {
    updateBody.description = updateBody.description.trim()
  }

  const { data, error } = await client
    .from('tasks')
    .update(updateBody)
    .eq('id', taskId)
    .select(
      'id, user_id, course_id, title, description, category, priority, status, deadline, created_at, updated_at, courses(id, code, name)',
    )
    .single()

  if (error) throw error
  return data
}

export async function deleteTask(taskId) {
  const client = ensureClient()
  const { error } = await client.from('tasks').delete().eq('id', taskId)
  if (error) throw error
}

// ----------------------------------------------------------------------------
// CALENDAR EVENTS
// ----------------------------------------------------------------------------
export async function fetchCalendarEvents() {
  const client = ensureClient()
  const { data, error } = await client
    .from('calendar_events')
    .select(
      'id, user_id, title, description, category, event_date, start_time, end_time, linked_task_id, created_at, updated_at',
    )
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true, nullsFirst: true })

  if (error) throw error
  return data ?? []
}

export async function createCalendarEvent(userId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('calendar_events')
    .insert({
      user_id: userId,
      title: payload.title.trim(),
      description: (payload.description ?? '').trim(),
      category: payload.category,
      event_date: payload.event_date,
      start_time: payload.start_time || null,
      end_time: payload.end_time || null,
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateCalendarEvent(eventId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('calendar_events')
    .update({
      title: payload.title.trim(),
      description: (payload.description ?? '').trim(),
      category: payload.category,
      event_date: payload.event_date,
      start_time: payload.start_time || null,
      end_time: payload.end_time || null,
    })
    .eq('id', eventId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteCalendarEvent(eventId) {
  const client = ensureClient()
  const { error } = await client.from('calendar_events').delete().eq('id', eventId)
  if (error) throw error
}

// ----------------------------------------------------------------------------
// STUDY SESSIONS
// ----------------------------------------------------------------------------
export async function fetchStudySessions(limit = 50) {
  const client = ensureClient()
  const { data, error } = await client
    .from('study_sessions')
    .select(
      'id, course_id, topic_id, duration_seconds, started_at, finished_at, notes, created_at, courses(code, name), topics(title)',
    )
    .order('finished_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return data ?? []
}

export async function createStudySession(userId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('study_sessions')
    .insert({
      user_id: userId,
      course_id: payload.course_id || null,
      topic_id: payload.topic_id || null,
      duration_seconds: Math.max(1, Math.round(payload.duration_seconds)),
      started_at: payload.started_at,
      finished_at: payload.finished_at,
      notes: (payload.notes ?? '').trim(),
    })
    .select(
      'id, course_id, topic_id, duration_seconds, started_at, finished_at, notes, created_at, courses(code, name), topics(title)',
    )
    .single()

  if (error) throw error
  return data
}

export async function deleteStudySession(sessionId) {
  const client = ensureClient()
  const { error } = await client.from('study_sessions').delete().eq('id', sessionId)
  if (error) throw error
}

export async function fetchCourseStudyDuration(courseId) {
  const client = ensureClient()
  const { data, error } = await client
    .from('study_sessions')
    .select('duration_seconds')
    .eq('course_id', courseId)

  if (error) throw error
  return (data ?? []).reduce((sum, row) => sum + (row.duration_seconds ?? 0), 0)
}

// ----------------------------------------------------------------------------
// SETTINGS
// ----------------------------------------------------------------------------
export async function fetchSettings(userId) {
  const client = ensureClient()
  const { data, error } = await client
    .from('settings')
    .select('id, user_id, daily_study_target, default_timer, theme, updated_at')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function upsertSettings(userId, payload) {
  const client = ensureClient()
  const { data, error } = await client
    .from('settings')
    .upsert(
      {
        user_id: userId,
        daily_study_target: Math.max(15, Math.min(720, Number(payload.daily_study_target) || 120)),
        default_timer: Math.max(5, Math.min(180, Number(payload.default_timer) || 25)),
        theme: payload.theme === 'dark' ? 'dark' : 'light',
      },
      { onConflict: 'user_id' },
    )
    .select('id, user_id, daily_study_target, default_timer, theme, updated_at')
    .single()

  if (error) throw error
  return data
}

// ----------------------------------------------------------------------------
// SUMMARY COUNTS (for Phase 3/5 placeholder pages)
// ----------------------------------------------------------------------------
export async function fetchTableCount(tableName) {
  const client = ensureClient()
  const { count, error } = await client
    .from(tableName)
    .select('*', { count: 'exact', head: true })
  if (error) throw error
  return count ?? 0
}
