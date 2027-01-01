import { Loader2 } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'
import { Modal } from './Modal'

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  loading = false,
}) {
  const { t } = useLanguage()
  return (
    <Modal open={open} onClose={onClose} title={title ?? t.common.confirmDelete} size="sm">
      <p className="text-sm text-ink-muted leading-relaxed">{message}</p>
      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle disabled:opacity-60 transition cursor-pointer"
        >
          {t.common.cancel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#B42318] px-4 py-2 text-sm font-semibold text-white hover:bg-[#912018] disabled:opacity-60 transition cursor-pointer"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel ?? t.common.delete}
        </button>
      </div>
    </Modal>
  )
}

export default ConfirmDialog
