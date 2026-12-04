import { useSyncExternalStore } from 'react'
import { isSandboxed } from './devSandbox'

/**
 * Upside Down + B-SIDE — shared state.
 *
 * Saved (localStorage `mayar-os:flip`, { v, pending, seen, turned }):
 *   pending — GOTCHA was caught but the flip hasn't played yet (it plays on a later eligible visit);
 *   seen    — the flip has played: it happens once per visitor;
 *   turned  — B-SIDE step 1 of 2: the record has been turned over (the flipped desktop restored,
 *             or the Side B grid rotated). Step 2 is naming the side, which earns the `b-side` key.
 * This page only (never saved): `flipped` — the desktop is upside down right now (a reload always
 * comes back upright); `devPending` — the dev toolbar asked for a flip, whatever has been seen.
 *
 * Also the coordinate mapping for code that works in screen space: while flipped, the desktop is
 * rotated 180° about the centre of the viewport, so a screen point (x, y) is desktop point (W−x, H−y).
 */

const STORAGE_KEY = 'mayar-os:flip'
const EMPTY = { pending: false, seen: false, turned: false }

function read() {
  try {
    const data = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null')
    if (!data) return EMPTY
    return { pending: data.pending === true, seen: data.seen === true, turned: data.turned === true }
  } catch {
    return EMPTY
  }
}

let state = { ...read(), flipped: false, devPending: false }

/** A flip left pending by an earlier visit waits for a calm moment instead of playing straight away. */
export const PENDING_AT_LOAD = state.pending
const listeners = new Set()

function set(patch) {
  state = { ...state, ...patch }
  if (!isSandboxed()) {
    try {
      const { pending, seen, turned } = state
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, pending, seen, turned }))
    } catch {
      /* storage unavailable — still applies for this visit */
    }
  }
  listeners.forEach((l) => l())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** { flipped, pending, seen, turned, devPending } — re-renders on every change. */
export function useFlip() {
  return useSyncExternalStore(subscribe, () => state)
}

/** GOTCHA's catch sequence finished: the flip is now due (kept across reloads until it plays). */
export function requestFlip() {
  if (!state.seen) set({ pending: true })
}

/** The flip plays. */
export function flipDesktop() {
  set({ flipped: true, pending: false, seen: true, devPending: false })
}

/** Turned back upright (rotate button / Escape) — also B-SIDE step 1. */
export function restoreDesktop() {
  if (!state.flipped) return
  set({ flipped: false, turned: true })
}

/** The Side B grid was rotated the right way up — B-SIDE step 1. */
export function markTurned() {
  if (!state.turned) set({ turned: true })
}

/** Development only (Easter egg toolbar): flip now, whatever has been seen; Reset forgets it all. */
export function devFlipNow() {
  set({ devPending: true })
}
export function devResetFlip() {
  set({ ...EMPTY, flipped: false, devPending: false })
}

/* ── Screen ↔ desktop coordinates ──────────────────────────────────────── */

/** Screen point → desktop point (identity while upright). */
export function toDesktopPoint(x, y) {
  if (!state.flipped) return { x, y }
  return { x: window.innerWidth - x, y: window.innerHeight - y }
}

/**
 * A getBoundingClientRect() (screen space) → the same box in desktop space (identity while upright).
 * Returns a plain { left, top, right, bottom, width, height }.
 */
export function toDesktopRect(r) {
  if (!state.flipped) return r
  const W = window.innerWidth
  const H = window.innerHeight
  return { left: W - r.right, top: H - r.bottom, right: W - r.left, bottom: H - r.top, width: r.width, height: r.height }
}

/** A pointer event's position in desktop space. */
export function desktopPoint(e) {
  return toDesktopPoint(e.clientX, e.clientY)
}

/** An element's box in desktop space. */
export function desktopBox(el) {
  return toDesktopRect(el.getBoundingClientRect())
}
