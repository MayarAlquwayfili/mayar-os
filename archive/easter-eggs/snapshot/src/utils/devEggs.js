import { useSyncExternalStore } from 'react'

/**
 * Dev-only bridge for desktop puzzles: the lock-screen Easter egg toolbar sets which desktop egg is
 * under test, then enters the Desktop. The egg shows unsolved with fast hints, without touching
 * saved keys. `nonce` changes on every selection so the egg starts over.
 * Only ever written from dev-only controls, so in production it stays `{ test: null }`.
 */

let state = { test: null, nonce: 0 }
const listeners = new Set()

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setDevDesktopTest(test) {
  state = { test, nonce: state.nonce + 1 }
  listeners.forEach((l) => l())
}

export function useDevDesktopTest() {
  return useSyncExternalStore(subscribe, () => state)
}
