import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''

const PLACEHOLDER_VALUES = new Set(['URL_PROJECT_LO', 'KEY_LO'])

function validateSupabaseEnv(url, key) {
  if (!url || PLACEHOLDER_VALUES.has(url)) {
    return 'VITE_SUPABASE_URL belum diisi pada .env.local.'
  }

  if (!/^https?:\/\//i.test(url)) {
    return 'VITE_SUPABASE_URL harus berupa URL yang valid (dimulai dengan https://).'
  }

  if (!key || PLACEHOLDER_VALUES.has(key)) {
    return 'VITE_SUPABASE_PUBLISHABLE_KEY belum diisi pada .env.local.'
  }

  return null
}

export const supabaseConfigError = validateSupabaseEnv(supabaseUrl, supabaseKey)
export const isSupabaseConfigured = supabaseConfigError === null

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
