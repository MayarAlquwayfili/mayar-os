/**
 * The visitor's Light / Dark choice, kept in localStorage so it survives refreshes and later visits.
 * index.html applies it to <html data-theme> before the app loads, so the right theme paints first.
 * No saved choice means the default (light). Storage failures fall back to the default silently.
 */

export const THEME_KEY = 'mayar-os:theme'
const DEFAULT_THEME = 'light'

export function readTheme() {
  try {
    const t = window.localStorage.getItem(THEME_KEY)
    return t === 'dark' || t === 'light' ? t : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* storage unavailable — the choice lasts for this visit only */
  }
}
