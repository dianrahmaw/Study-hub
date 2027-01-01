import { useCallback, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase'
import { AuthContext } from './authContextInstance'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [authError, setAuthError] = useState(supabaseConfigError)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined
    }

    let isMounted = true

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return
        if (error) {
          setAuthError(error.message)
        } else {
          setSession(data.session ?? null)
        }
        setLoading(false)
      })
      .catch((err) => {
        if (!isMounted) return
        setAuthError(err instanceof Error ? err.message : 'Gagal memuat sesi autentikasi.')
        setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return
      setSession(nextSession ?? null)
      setLoading(false)

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false)
      }
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) {
      return { error: new Error(supabaseConfigError || 'Supabase belum terkonfigurasi.') }
    }
    setAuthError(null)
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) {
      setAuthError(error.message)
    }
    return { data, error }
  }, [])

  const signUp = useCallback(async (email, password, fullName = '') => {
    if (!supabase) {
      return { error: new Error(supabaseConfigError || 'Supabase belum terkonfigurasi.') }
    }
    setAuthError(null)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: {
          full_name: fullName.trim(),
        },
      },
    })
    if (error) {
      setAuthError(error.message)
    }
    return { data, error }
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) {
      return { error: new Error(supabaseConfigError || 'Supabase belum terkonfigurasi.') }
    }
    setAuthError(null)
    const { error } = await supabase.auth.signOut()
    if (error) {
      setAuthError(error.message)
    }
    return { error }
  }, [])

  const sendPasswordReset = useCallback(async (email) => {
    if (!supabase) {
      return { error: new Error(supabaseConfigError || 'Supabase belum terkonfigurasi.') }
    }
    setAuthError(null)
    const redirectTo = `${window.location.origin}/`
    const { data, error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    })
    if (error) {
      setAuthError(error.message)
    }
    return { data, error }
  }, [])

  const updatePassword = useCallback(async (newPassword) => {
    if (!supabase) {
      return { error: new Error(supabaseConfigError || 'Supabase belum terkonfigurasi.') }
    }
    setAuthError(null)
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    })
    if (error) {
      setAuthError(error.message)
    } else {
      setIsPasswordRecovery(false)
    }
    return { data, error }
  }, [])

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      authError,
      isPasswordRecovery,
      isConfigured: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      sendPasswordReset,
      updatePassword,
    }),
    [session, loading, authError, isPasswordRecovery, signIn, signUp, signOut, sendPasswordReset, updatePassword],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
