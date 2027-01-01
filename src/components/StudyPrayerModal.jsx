import { useLanguage } from '../hooks/useLanguage'
import { Modal } from './Modal'

export function StudyPrayerModal({ open, mode = 'before', onClose, onSignOut }) {
  const { t } = useLanguage()
  const isBefore = mode === 'before'

  const title = isBefore ? t.prayer.beforeTitle : t.prayer.afterTitle
  const subtitle = isBefore ? t.prayer.beforeSub : t.prayer.afterSub
  const arabic = isBefore ? t.prayer.beforeArabic : t.prayer.afterArabic
  const latin = isBefore ? t.prayer.beforeLatin : t.prayer.afterLatin
  const meaning = isBefore ? t.prayer.beforeMeaning : t.prayer.afterMeaning
  const actionLabel = isBefore ? t.prayer.beforeAction : t.prayer.afterAction

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle} size="md">
      <div className="space-y-5">
        <div className="rounded-xl border border-line bg-canvas/70 px-5 py-6 text-center space-y-4">
          <p
            dir="rtl"
            lang="ar"
            style={{ fontFamily: '"Noto Naskh Arabic", "Traditional Arabic", serif' }}
            className="text-[1.65rem] sm:text-[1.85rem] leading-[2.05] text-ink font-normal"
          >
            {arabic}
          </p>
          <p className="text-sm italic text-accent leading-relaxed">{latin}</p>
          <p className="text-sm text-ink-muted leading-relaxed">{meaning}</p>
        </div>

        <div className={`flex flex-col gap-2 ${!isBefore && onSignOut ? 'sm:flex-row' : ''}`}>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition cursor-pointer"
          >
            {actionLabel}
          </button>
          {!isBefore && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-subtle transition cursor-pointer"
            >
              {t.prayer.afterSignOut}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default StudyPrayerModal
