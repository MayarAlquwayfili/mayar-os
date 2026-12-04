/**
 * Development only — keeps Easter egg testing away from the visitor's real saved progress.
 *
 * The first time a dev toolbar control is used, the page enters the sandbox: the stores (keyring,
 * network, flip) keep working from their current values in memory, but stop writing to (or removing
 * from) localStorage. Solving, testing or resetting a puzzle then only changes this page's copy;
 * reloading the page brings back the real saved progress untouched.
 * In production `isSandboxed()` is always false.
 *
 * (The toolbar's "New visitor" button is the deliberate exception: it wipes saved progress on purpose.)
 */

let active = false

export function isSandboxed() {
  return import.meta.env.DEV && active
}

export function enterSandbox() {
  if (!import.meta.env.DEV || active) return
  active = true
}
