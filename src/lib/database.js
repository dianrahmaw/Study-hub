import { isSupabaseConfigured, supabase, supabaseConfigError } from './supabase'

export const REQUIRED_TABLES = [
  'profiles',
  'courses',
  'topics',
  'notes',
  'resources',
  'tasks',
  'calendar_events',
  'study_sessions',
  'settings',
]

function isMissingTableError(error) {
  return error?.code === '42P01' || error?.code === 'PGRST205'
}

export async function verifyDatabaseFoundation() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      error: supabaseConfigError || 'Supabase belum terkonfigurasi.',
      tables: [],
      summary: {
        courses: 0,
        topics: 0,
        tasks: 0,
        studySessions: 0,
      },
    }
  }

  try {
    const results = await Promise.all(
      REQUIRED_TABLES.map(async (tableName) => {
        const { count, error } = await supabase
          .from(tableName)
          .select('*', { count: 'exact', head: true })

        if (error) {
          return {
            tableName,
            ok: false,
            missing: isMissingTableError(error),
            count: 0,
            error: error.message,
          }
        }

        return {
          tableName,
          ok: true,
          missing: false,
          count: count ?? 0,
          error: null,
        }
      }),
    )

    const counts = Object.fromEntries(results.map((item) => [item.tableName, item.count]))
    const hasFailure = results.some((item) => !item.ok)

    return {
      ok: !hasFailure,
      error: hasFailure
        ? 'Sebagian tabel belum siap atau tidak dapat diakses dengan sesi saat ini.'
        : null,
      tables: results,
      summary: {
        courses: counts.courses ?? 0,
        topics: counts.topics ?? 0,
        tasks: counts.tasks ?? 0,
        studySessions: counts.study_sessions ?? 0,
      },
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghubungi server Supabase.',
      tables: [],
      summary: {
        courses: 0,
        topics: 0,
        tasks: 0,
        studySessions: 0,
      },
    }
  }
}
