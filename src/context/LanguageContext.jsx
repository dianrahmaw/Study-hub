import { useCallback, useEffect, useMemo, useState } from 'react'
import { LanguageContext } from './languageContextInstance'
import { getCopy } from '../lib/i18n'

const STORAGE_KEY = 'study-hub-lang'

function getInitialLang() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'id') return saved
  } catch {
    // Ignore storage errors
  }
  return 'en'
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(getInitialLang)

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      window.localStorage.setItem(STORAGE_KEY, lang)
    } catch {
      // Ignore storage errors
    }
  }, [lang])

  const setLang = useCallback((nextLang) => {
    setLangState(nextLang === 'id' ? 'id' : 'en')
  }, [])

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'en' ? 'id' : 'en'))
  }, [])

  const t = useMemo(() => getCopy(lang), [lang])

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t],
  )

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  )
}
