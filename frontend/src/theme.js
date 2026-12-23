// Тема оформления: 'light' или 'dark'. Пока пользователь не выбрал сам — как в настройках системы.
const KEY = 'sklad-theme'

export function getTheme() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* хранилище недоступно — берём системную */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(theme, remember = false) {
  document.documentElement.dataset.theme = theme
  if (remember) {
    try { localStorage.setItem(KEY, theme) } catch { /* приватный режим — просто не запоминаем */ }
  }
}
