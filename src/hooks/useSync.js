import { useContext } from 'react'
import { SyncContext } from '../context/syncContextInstance'

export function useSync() {
  const context = useContext(SyncContext)
  if (!context) {
    throw new Error('useSync harus digunakan di dalam SyncProvider.')
  }
  return context
}
