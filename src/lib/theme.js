export function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light'
  document.documentElement.dataset.theme = next
  const meta = document.getElementById('theme-color-meta')
  if (meta) {
    meta.setAttribute('content', next === 'dark' ? '#1E242D' : '#F6F7F9')
  }
}
