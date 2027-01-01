import { Cloud, CloudOff, Loader2, RefreshCw } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'
import { useSync } from '../hooks/useSync'

export function SyncIndicator({ compact = false }) {
  const { connectionState, triggerManualSync } = useSync()
  const { t } = useLanguage()

  const config = {
    synced: {
      label: t.sync.synced,
      pill: 'bg-ok-bg text-ok-ink border-ok-line',
      icon: Cloud,
    },
    connecting: {
      label: t.sync.connecting,
      pill: 'bg-warn-bg text-warn-ink border-warn-line',
      icon: Loader2,
      spin: true,
    },
    offline: {
      label: t.sync.offline,
      pill: 'bg-bad-bg text-bad-ink border-bad-line',
      icon: CloudOff,
    },
    error: {
      label: t.sync.error,
      pill: 'bg-bad-bg text-bad-ink border-bad-line',
      icon: RefreshCw,
    },
    idle: {
      label: t.sync.idle,
      pill: 'bg-surface-subtle text-ink-muted border-line',
      icon: Cloud,
    },
  }

  const active = config[connectionState] ?? config.idle
  const Icon = active.icon

  return (
    <button
      type="button"
      onClick={triggerManualSync}
      title={t.sync.tapToSync}
      aria-label={active.label}
      className={`inline-flex items-center gap-1.5 rounded-full border text-xs font-medium transition hover:opacity-90 cursor-pointer ${
        compact ? 'h-8 w-8 justify-center' : 'px-2.5 py-1'
      } ${active.pill}`}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${active.spin ? 'animate-spin' : ''}`} />
      {!compact && <span>{active.label}</span>}
    </button>
  )
}

export default SyncIndicator
