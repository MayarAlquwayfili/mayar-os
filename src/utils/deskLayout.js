/**
 * Where the visitor has dragged desktop items (folders and the shared Notion / Coffee / Figma items),
 * so the arrangement survives a refresh or a later visit.
 *
 * Saved in localStorage under `mayar-os:desk-layout` as fractions of the desktop area
 * ({ v, items: { [id]: { fx, fy } } }), so a layout made on one screen size lands in the same place,
 * proportionally, on another. Free placement (desktop widths) stores positions; the paged flow desktop
 * (phones, tablets) stores how far an item was nudged from its slot, under `flow:<id>`, as fractions of
 * the page. Theme never touches any of it. Storage failures degrade to the default layout silently.
 */

const STORAGE_KEY = 'mayar-os:desk-layout'
/** Room a desk item takes, so a restored position never pushes it off the desktop. */
const ITEM_W = 132
const ITEM_H = 140
/** Items larger than a folder (the name logo). */
const ITEM_SIZE = { identity: { w: 270, h: 300 } }
const FLOW_PREFIX = 'flow:'

function read() {
  try {
    const data = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null')
    return data && data.v === 1 && data.items && typeof data.items === 'object' ? data.items : {}
  } catch {
    return {}
  }
}

/** Saved positions in px for a desktop of `w` × `h`, clamped inside it. */
export function readDeskLayout(w, h) {
  const out = {}
  for (const [id, p] of Object.entries(read())) {
    if (id.startsWith(FLOW_PREFIX)) continue
    if (!Number.isFinite(p?.fx) || !Number.isFinite(p?.fy)) continue
    const size = ITEM_SIZE[id] ?? { w: ITEM_W, h: ITEM_H }
    out[id] = {
      x: Math.round(Math.min(Math.max(0, p.fx * w), Math.max(0, w - size.w))),
      y: Math.round(Math.min(Math.max(0, p.fy * h), Math.max(0, h - size.h))),
    }
  }
  return out
}

/** Remember one item's position (px) on a desktop of `w` × `h`. */
export function saveDeskItem(id, pos, w, h) {
  if (!w || !h) return
  try {
    const items = { ...read(), [id]: { fx: pos.x / w, fy: pos.y / h } }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, items }))
  } catch {
    /* storage unavailable — the layout lasts for this visit only */
  }
}

/** Flow desktop: saved nudges as fractions of the page ({ [id]: { fx, fy } }). */
export function readFlowOffsets() {
  const out = {}
  for (const [key, p] of Object.entries(read())) {
    if (!key.startsWith(FLOW_PREFIX) || !Number.isFinite(p?.fx) || !Number.isFinite(p?.fy)) continue
    out[key.slice(FLOW_PREFIX.length)] = { fx: p.fx, fy: p.fy }
  }
  return out
}

/** Flow desktop: remember how far `id` was moved from its slot (px) on a page of `w` × `h`. */
export function saveFlowOffset(id, dx, dy, w, h) {
  if (!w || !h) return
  try {
    const items = { ...read(), [FLOW_PREFIX + id]: { fx: dx / w, fy: dy / h } }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, items }))
  } catch {
    /* storage unavailable — the layout lasts for this visit only */
  }
}
