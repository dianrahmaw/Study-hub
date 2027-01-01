import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SyncContext } from './syncContextInstance'

export function SyncProvider({ children }) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const [channelStatuses, setChannelStatuses] = useState({})
  const [lastSyncedAt, setLastSyncedAt] = useState(null)
  const [reconnectTick, setReconnectTick] = useState(0)
  const [resubscribeEpoch, setResubscribeEpoch] = useState(0)
  const wasOfflineRef = useRef(false)

  useEffect(() => {
    const handleOffline = () => {
      wasOfflineRef.current = true
      setIsOnline(false)
    }

    const handleOnline = () => {
      setIsOnline(true)
      setReconnectTick((prev) => prev + 1)
      setResubscribeEpoch((prev) => prev + 1)
      wasOfflineRef.current = false
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && wasOfflineRef.current) {
        wasOfflineRef.current = false
        setReconnectTick((prev) => prev + 1)
        setResubscribeEpoch((prev) => prev + 1)
      }
    }

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  const reportChannelStatus = useCallback((channelKey, status) => {
    setChannelStatuses((prev) => {
      if (status === null) {
        if (!(channelKey in prev)) return prev
        const next = { ...prev }
        delete next[channelKey]
        return next
      }
      if (prev[channelKey] === status) return prev
      return { ...prev, [channelKey]: status }
    })
    if (status === 'SUBSCRIBED') {
      setLastSyncedAt(new Date().toISOString())
    }
  }, [])

  const markSynced = useCallback(() => {
    setLastSyncedAt(new Date().toISOString())
  }, [])

  const statusValues = Object.values(channelStatuses)
  let connectionState = 'idle'
  if (!isOnline) {
    connectionState = 'offline'
  } else if (
    statusValues.some((s) => s === 'CHANNEL_ERROR' || s === 'TIMED_OUT')
  ) {
    connectionState = 'error'
  } else if (statusValues.some((s) => s === 'SUBSCRIBED')) {
    connectionState = 'synced'
  } else if (statusValues.length > 0) {
    connectionState = 'connecting'
  }

  const triggerManualSync = useCallback(() => {
    setReconnectTick((prev) => prev + 1)
    if (connectionState === 'error') {
      setResubscribeEpoch((prev) => prev + 1)
    }
  }, [connectionState])

  const value = useMemo(
    () => ({
      isOnline,
      connectionState,
      lastSyncedAt,
      reconnectTick,
      resubscribeEpoch,
      reportChannelStatus,
      markSynced,
      triggerManualSync,
    }),
    [
      isOnline,
      connectionState,
      lastSyncedAt,
      reconnectTick,
      resubscribeEpoch,
      reportChannelStatus,
      markSynced,
      triggerManualSync,
    ],
  )

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}
