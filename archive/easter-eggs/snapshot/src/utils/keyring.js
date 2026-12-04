import { useSyncExternalStore } from 'react'
import { isSandboxed } from './devSandbox'

/**
 * Keyring — the visitor's collected Easter-egg keys.
 *
 * One shared, live list: the lock screen, the Wi-Fi menu and the menu-bar Key Collection all read it
 * through `useKeys()`, and every change goes through `saveKey` / `clearKeys`, so they always agree.
 * Persisted in localStorage as { v, keys, updatedAt } (same shape as before, so earned keys carry over);
 * other tabs stay in sync through the `storage` event.
 * Keys are also passwords: typed on the lock screen they always unlock.
 * Storage failures (private mode, blocked storage) degrade to "first visit" silently.
 * While the dev toolbar's sandbox is on (development only), changes stay in memory — see devSandbox.js.
 */

const STORAGE_KEY = 'mayar-os:keyring'

/**
 * The six keys, in collection order. Aliases are compared after trim + lowercase.
 * `location` is deliberately vague — the collection shows it for keys not found yet.
 */
export const KEYS = {
  watermelon: {
    aliases: ['watermelon'],
    name: 'Watermelon',
    location: 'lock',
    found: 'Water was only half the story.',
  },
  coffee: {
    aliases: ['coffee', 'c0ffee', '#c0ffee'],
    name: 'Coffee',
    location: 'lock',
    found: '#C0FFEE o’clock. My favourite time of day.',
  },
  sparkle: {
    aliases: ['sparkle', 'sparkles', '✦'],
    name: 'Sparkle',
    location: 'lock',
    found: 'Pulled from behind the avatar.',
  },
  mayar: {
    aliases: ['mayar'],
    name: 'Mayar',
    location: 'desktop',
    found: 'Joined Mayar’s iPhone. First-name basis now.',
  },
  gotcha: {
    aliases: ['gotcha'],
    name: 'Gotcha',
    subtitle: 'Catch Me If You Can',
    location: 'desktop',
    desktopOnly: true, // typed on the lock screen it's just a guest password: the key is earned on the desktop
    found: 'Okay okay, you got it.',
  },
  'b-side': {
    aliases: ['b-side', 'bside', 'b side'],
    name: 'B-SIDE',
    location: 'desktop',
    desktopOnly: true,
    found: 'Every record has two sides.',
  },
}

export const KEY_IDS = Object.keys(KEYS)

export const KEY_LOCATIONS = {
  lock: 'Somewhere on the Lock Screen.',
  desktop: 'Somewhere on the Desktop.',
}

/** Returns the key id a typed password matches, or null. Case-insensitive, ignores surrounding spaces. */
export function matchKey(input) {
  const value = String(input ?? '').trim().toLowerCase()
  if (!value) return null
  return KEY_IDS.find((id) => KEYS[id].aliases.includes(value)) ?? null
}

function read() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const data = JSON.parse(raw)
    const keys = Array.isArray(data?.keys) ? data.keys : []
    return KEY_IDS.filter((id) => keys.includes(id))
  } catch {
    return []
  }
}

/* ── Live store ────────────────────────────────────────────────────────────── */

let keys = read()
/** Keys earned during this page visit that the collection hasn't celebrated yet. */
let fresh = []
const listeners = new Set()
const emit = () => listeners.forEach((l) => l())

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY && e.key !== null) return
    if (isSandboxed()) return
    keys = read()
    emit()
  })
}

/** The collected key ids, in collection order. Re-renders whenever a key is earned or cleared. */
export function useKeys() {
  return useSyncExternalStore(subscribe, () => keys)
}

/** Keys earned this visit and not yet shown off by the collection (see `acknowledgeFreshKeys`). */
export function useFreshKeys() {
  return useSyncExternalStore(subscribe, () => fresh)
}

export function acknowledgeFreshKeys() {
  if (!fresh.length) return
  fresh = []
  emit()
}

/** Current list, for code outside React. */
export function loadKeys() {
  return keys
}

/** Adds a key and returns the new list. Never throws. */
export function saveKey(id) {
  if (!KEYS[id] || keys.includes(id)) return keys
  keys = KEY_IDS.filter((k) => k === id || keys.includes(k))
  fresh = [...fresh, id]
  if (!isSandboxed()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, keys, updatedAt: Date.now() }))
    } catch {
      /* storage unavailable — key still works for this visit */
    }
  }
  emit()
  return keys
}

/** Forgets every earned key — first-visit state (used by the dev-only Easter egg test toolbar's Reset). */
export function clearKeys() {
  if (!isSandboxed()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* storage unavailable — nothing to clear */
    }
  }
  keys = []
  fresh = []
  emit()
  return keys
}
