/**
 * Where the visitor has dragged desktop items (folders and the shared Notion / Coffee / Figma items),
 * so the arrangement survives a refresh or a later visit.
 *
 * Saved in localStorage under `mayar-os:desk-layout` as fractions of the desktop area
 * ({ v, items: { [id]: { fx, fy } } }), so a layout made on one screen size lands in the same place,
 * proportionally, on another. Only free placement (desktop widths) reads or writes it; the flow grid on
 * phones and tablets places items itself. Storage failures degrade to the default layout silently.
 */

const STORAGE_KEY = 'mayar-os:desk-layout'
/** Room a desk item takes, so a restored position never pushes it off the desktop. */
const ITEM_W = 132
const ITEM_H = 140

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
    if (!Number.isFinite(p?.fx) || !Number.isFinite(p?.fy)) continue
    out[id] = {
      x: Math.round(Math.min(Math.max(0, p.fx * w), Math.max(0, w - ITEM_W))),
      y: Math.round(Math.min(Math.max(0, p.fy * h), Math.max(0, h - ITEM_H))),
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
