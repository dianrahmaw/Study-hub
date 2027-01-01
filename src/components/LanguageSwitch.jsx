import { useLanguage } from '../hooks/useLanguage'

export function LanguageSwitch({ compact = false }) {
  const { lang, setLang } = useLanguage()

  return (
    <div
      role="group"
      aria-label="Language"
      className={`inline-flex rounded-lg bg-surface-subtle p-0.5 ${compact ? '' : 'w-full'}`}
    >
      {[
        { code: 'en', label: compact ? 'EN' : 'English' },
        { code: 'id', label: compact ? 'ID' : 'Indonesia' },
      ].map((opt) => {
        const active = lang === opt.code
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLang(opt.code)}
            aria-pressed={active}
            className={`rounded-md text-xs font-semibold transition cursor-pointer ${
              compact ? 'px-2 py-1' : 'flex-1 py-2 text-sm'
            } ${
              active
                ? 'bg-surface text-accent shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export default LanguageSwitch
