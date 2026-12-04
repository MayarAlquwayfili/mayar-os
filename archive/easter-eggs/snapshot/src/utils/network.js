import { useSyncExternalStore } from 'react'
import { isSandboxed } from './devSandbox'

/**
 * Shared Wi-Fi state for the Network menu (lock screen utility bar + desktop menu bar).
 * One store so both menus always agree — e.g. joining Mayar's iPhone on the lock screen
 * is already reflected in the menu bar underneath it.
 * Persisted in localStorage as { v, current, mayarKnown }.
 */

const STORAGE_KEY = 'mayar-os:network'

export const NETWORKS = {
  studio: { name: 'Studio Guest', strength: 3, secured: false },
  brewcha: { name: 'Brewcha Café', strength: 2, secured: false, decoy: true },
  printer: { name: 'DIRECT-Printer', strength: 1, secured: true, decoy: true },
  mayar: { name: "Mayar's iPhone", hotspot: true, secured: true },
}

const DEFAULT_STATE = { current: 'studio', mayarKnown: false }

function read() {
  try {
    const data = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null')
    if (!data) return DEFAULT_STATE
    return {
      current: NETWORKS[data.current] && !NETWORKS[data.current].decoy ? data.current : 'studio',
      mayarKnown: data.mayarKnown === true,
    }
  } catch {
    return DEFAULT_STATE
  }
}

let state = read()
const listeners = new Set()

function write(next) {
  state = next
  if (!isSandboxed()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, ...next }))
    } catch {
      /* storage unavailable — state still applies for this visit */
    }
  }
  listeners.forEach((l) => l())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useNetworkState() {
  return useSyncExternalStore(subscribe, () => state)
}

export function joinNetwork(id) {
  if (!NETWORKS[id] || NETWORKS[id].decoy) return
  write({ ...state, current: id, mayarKnown: state.mayarKnown || id === 'mayar' })
}

/** Back to the first-visit network state (used by the dev-only Easter egg test toolbar's Reset). */
export function resetNetwork() {
  if (!isSandboxed()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* storage unavailable */
    }
  }
  state = DEFAULT_STATE
  listeners.forEach((l) => l())
}
