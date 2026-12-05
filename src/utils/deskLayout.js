/**
 * Where the visitor has dragged desktop items (folders and the shared Notion / Coffee / Figma items),
 * so the arrangement survives a refresh or a later visit.
 *
 * Saved in localStorage under `mayar-os:desk-layout` as fractions of the desktop area
 * ({ v, items: { [id]: { fx, fy } } }), so a layout made on one screen size lands in the same place,
 * proportionally, on another. Only free placement (desktop widths) reads or writes it; the paged flow
 * desktop on phones and tablets places items itself. Theme never touches it. Storage failures degrade
 * to the default layout silently. (Entries under `flow:` are from an earlier build and are ignored.)
 */

const STORAGE_KEY = 'mayar-os:desk-layout'
/** Room a desk item takes, so a restored position never pushes it off the desktop. */
const ITEM_W = 132
const ITEM_H = 140
/** Items larger than a folder (the name logo, the stickers, the status toggle). */
const ITEM_SIZE = {
  identity: { w: 270, h: 300 },
  'sticker-locked-in': { w: 240, h: 270 },
  'sticker-see-ya': { w: 330, h: 165 },
  /** The status toggle, open (it is 41px tall closed). */
  status: { w: 340, h: 170 },
}
const LEGACY_FLOW_PREFIX = 'flow:'

function read() {
  try {
    const data = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null')
    return data && data.v === 1 && data.items && typeof data.items === 'object' ? data.items : {}
  } catch {
    return {}
  }
}

/** A position given as fractions of a desktop of `w` × `h`, in px, clamped inside it. */
export function deskXYFromFraction(id, fx, fy, w, h) {
  const size = ITEM_SIZE[id] ?? { w: ITEM_W, h: ITEM_H }
  return {
    x: Math.round(Math.min(Math.max(0, fx * w), Math.max(0, w - size.w))),
    y: Math.round(Math.min(Math.max(0, fy * h), Math.max(0, h - size.h))),
  }
}

/** Saved positions in px for a desktop of `w` × `h`, clamped inside it. */
export function readDeskLayout(w, h) {
  const out = {}
  for (const [id, p] of Object.entries(read())) {
    if (id.startsWith(LEGACY_FLOW_PREFIX)) continue
    if (!Number.isFinite(p?.fx) || !Number.isFinite(p?.fy)) continue
    out[id] = deskXYFromFraction(id, p.fx, p.fy, w, h)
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

