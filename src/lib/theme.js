const KEY = 'loookmark:theme'

export const isDark = () => document.documentElement.classList.contains('dark')

/** Toggles the `dark` class on <html>; the inline script in index.html applies it on load. */
export function toggleTheme() {
  const next = isDark() ? 'light' : 'dark'
  document.documentElement.classList.toggle('dark', next === 'dark')
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // no storage, theme just won't persist
  }
}
