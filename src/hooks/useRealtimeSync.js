import { useEffect, useRef } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { useAuth } from './useAuth'
import { useSync } from './useSync'

/**
 * Subscribes a page to specific Supabase Realtime tables with:
 * - Automatic user_id/id row filtering
 * - Strict cleanup, deduplication, and stale-callback guard (isActive) on unmount
 * - Automatic channel resubscribe on offline -> online recovery
 * - Automatic refetch on reconnect or manual sync
 */
export function useRealtimeSync(channelKey, tables, { onEvent, onRefetch } = {}) {
  const { user } = useAuth()
  const { reconnectTick, resubscribeEpoch, reportChannelStatus, markSynced } = useSync()
  const userId = user?.id

  const onEventRef = useRef(onEvent)
  const onRefetchRef = useRef(onRefetch)
  const initialTickRef = useRef(reconnectTick)

  useEffect(() => {
    onEventRef.current = onEvent
    onRefetchRef.current = onRefetch
  })

  const tableListKey = Array.isArray(tables) ? tables.slice().sort().join(',') : ''

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !userId || !tableListKey) {
      return undefined
    }

    let isActive = true
    const activeTables = tableListKey.split(',').filter(Boolean)
    const uniqueChannelName = `studyhub:${channelKey}:${userId}`

    // Remove any lingering duplicate channel with the same topic before subscribing
    const existing = supabase
      .getChannels()
      .find((ch) => ch.topic === `realtime:${uniqueChannelName}`)
    if (existing) {
      supabase.removeChannel(existing)
    }

    let channel = supabase.channel(uniqueChannelName)

    for (const table of activeTables) {
      const filterColumn = table === 'profiles' ? 'id' : 'user_id'
      channel = channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter: `${filterColumn}=eq.${userId}`,
        },
        (payload) => {
          if (!isActive) return
          markSynced()
          onEventRef.current?.(table, payload)
        },
      )
    }

    channel.subscribe((status) => {
      if (!isActive) return
      reportChannelStatus(channelKey, status)
    })

    return () => {
      isActive = false
      reportChannelStatus(channelKey, null)
      supabase.removeChannel(channel)
    }
  }, [channelKey, tableListKey, userId, resubscribeEpoch, reportChannelStatus, markSynced])

  // Trigger refetch when device reconnects or user triggers manual sync
  useEffect(() => {
    if (reconnectTick === initialTickRef.current) return
    initialTickRef.current = reconnectTick
    onRefetchRef.current?.()
  }, [reconnectTick])
}
