import { Cloud, CloudOff, Loader2, RefreshCw } from 'lucide-react'
import { useSync } from '../hooks/useSync'

export function SyncIndicator({ compact = false }) {
  const { connectionState, triggerManualSync } = useSync()

  const config = {
    synced: {
      label: 'Synced',
      dot: 'bg-[#2F5E38]',
      pill: 'bg-[#E3EDE4]/80 text-[#2F5E38] border-[#C8DAC9]',
      icon: Cloud,
    },
    connecting: {
      label: 'Syncing...',
      dot: 'bg-[#7A5A1E]',
      pill: 'bg-[#F7ECD5] text-[#7A5A1E] border-[#E5CE9A]',
      icon: Loader2,
      spin: true,
    },
    offline: {
      label: 'Offline',
      dot: 'bg-[#8A422D]',
      pill: 'bg-[#F5E1DA] text-[#8A422D] border-[#E6C6BB]',
      icon: CloudOff,
    },
    error: {
      label: 'Retry sync',
      dot: 'bg-[#8A422D]',
      pill: 'bg-[#F5E1DA] text-[#8A422D] border-[#E6C6BB]',
      icon: RefreshCw,
    },
    idle: {
      label: 'Online',
      dot: 'bg-[#7A5C46]',
      pill: 'bg-[#FAF8F5] text-[#8C7A6B] border-[#EAE3D9]',
      icon: Cloud,
    },
  }

  const active = config[connectionState] ?? config.idle
  const Icon = active.icon

  return (
    <button
      type="button"
      onClick={triggerManualSync}
      title="Klik untuk sinkronisasi ulang data"
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:brightness-95 cursor-pointer ${active.pill}`}
    >
      <Icon className={`h-3 w-3 shrink-0 ${active.spin ? 'animate-spin' : ''}`} />
      {!compact && <span>{active.label}</span>}
    </button>
  )
}

export default SyncIndicator
