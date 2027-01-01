import { Loader2 } from 'lucide-react'
import { Modal } from './Modal'

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Konfirmasi Hapus',
  message,
  confirmLabel = 'Hapus',
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-sm text-[#8C7A6B] leading-relaxed">{message}</p>
      <div className="mt-5 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="rounded-xl border border-[#EAE3D9] bg-white px-4 py-2 text-sm font-medium text-[#3B2F2F] hover:bg-[#FAF8F5] disabled:opacity-60 transition cursor-pointer"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8A422D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#733524] disabled:opacity-60 transition cursor-pointer"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

export default ConfirmDialog
