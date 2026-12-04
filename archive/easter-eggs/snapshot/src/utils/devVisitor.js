/** Development only — used by the Easter egg dev controls (EasterEggDevToolbar.jsx). */

/**
 * Wipe everything the visitor journey remembers — welcome seen, returning visitor, keys, Wi-Fi —
 * then reload, so the next screen is the very first "Hello, Stranger." visit.
 * Only `mayar-os:` keys are touched (other site settings stay).
 */
export function startNewVisitor() {
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      Object.keys(store)
        .filter((k) => k.startsWith('mayar-os:'))
        .forEach((k) => store.removeItem(k))
    } catch {
      /* storage unavailable */
    }
  }
  window.location.reload()
}
