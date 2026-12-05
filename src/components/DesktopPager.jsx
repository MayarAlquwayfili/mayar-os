import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { readFlowOffsets, saveFlowOffset } from '../utils/deskLayout'

/** Desk item footprint (DESKTOP_ITEM_FRAME_BASE in App.jsx is 132px wide). */
const CELL_W = 132
/** Starting guess for an item's height; the real one is measured after the first render. */
const CELL_H_GUESS = 140
/** Room for the page dots between the items and the Dock. */
const DOTS_H = 28
/** Full-name logo artwork ratio (IdentityNameSticker). */
const LOGO_RATIO = 2441 / 2248
const LOGO_MAX_W = 270
/** Touch: hold this long to pick an item up (a quicker swipe turns the page instead). */
const HOLD_MS = 280
/** Movement that counts as a swipe (touch, before pick-up) or a drag (mouse). */
const MOVE_PX = 8

const clamp = (min, v, max) => Math.min(max, Math.max(min, v))

/**
 * Plans the pages. Each entry of `pageGroups` opens a new page (page 1: the name logo and the CV,
 * page 2: Brewcha and Side B, then the shared folders once they appear). A group that does not fit
 * the screen continues on the next page. The name logo takes the top-right corner of its page, sized
 * to the space.
 *
 * The spacing here mirrors .mos-desk-flow in index.css (same clamp() values).
 */
function planPages(items, pageGroups, box, cellH) {
  const vw = window.innerWidth
  const padX = clamp(10, vw * 0.03, 40)
  const padTop = clamp(12, vw * 0.03, 40)
  const colGap = clamp(4, vw * 0.02, 24)
  const rowGap = clamp(8, vw * 0.024, 28)

  const cols = Math.max(1, Math.floor((box.w - 2 * padX + colGap) / (CELL_W + colGap)))
  const availH = box.h - padTop - box.dock - DOTS_H - 8
  const rows = Math.max(1, Math.floor((availH + rowGap) / (cellH + rowGap)))
  const colW = (box.w - 2 * padX - (cols - 1) * colGap) / cols

  const logoSpanC = box.w >= 640 && cols >= 3 ? 2 : 1
  const areaW = logoSpanC * colW + (logoSpanC - 1) * colGap
  const maxLogoH = rows * cellH + (rows - 1) * rowGap
  const logoW = Math.max(0, Math.min(LOGO_MAX_W, areaW, maxLogoH / LOGO_RATIO))
  const logoSpanR = Math.min(rows, Math.max(1, Math.ceil((logoW * LOGO_RATIO + rowGap) / (cellH + rowGap))))
  const perPage = cols * rows

  const present = new Set(items.map((it) => it.id))
  const grouped = new Set(pageGroups.flat())
  const groups = [...pageGroups, items.map((it) => it.id).filter((id) => !grouped.has(id))]
    .map((g) => g.filter((id) => present.has(id)))
    .filter((g) => g.length)

  const pages = []
  for (const group of groups) {
    let page = null
    for (const id of group) {
      const isLogo = items.find((it) => it.id === id)?.group === 'identity'
      const need = isLogo ? logoSpanC * logoSpanR : 1
      if (!page || page.free < need) {
        page = { ids: [], free: perPage }
        pages.push(page)
      }
      page.ids.push(id)
      page.free -= need
    }
  }
  return { cols, logoW, logoSpanC, logoSpanR, pages: pages.map((p) => p.ids) }
}

/**
 * Flow desktop (below the desktop breakpoint): the desk items on pages swiped horizontally, with page
 * dots above the Dock — the Angel Bite way, still one Mayar OS desktop.
 *
 * - Swipe (or trackpad) moves between pages, snapping to each; a mouse wheel turns pages too.
 * - Dots show the current page; tap a dot to go there, or drag along the dots to scrub.
 * - A window sheet covering the desk hides the dots.
 * - `movable` items can be moved around their page: touch and hold, then drag (a quick swipe still
 *   turns the page); with a mouse, just drag. Where they were left is saved (utils/deskLayout).
 *
 * `items`: [{ id, group: 'identity' | 'projects' | 'shared', node }].
 */
export default function DesktopPager({ items, pageGroups = [], movable = [], uiTheme = 'light', dotsHidden = false }) {
  const scrollerRef = useRef(null)
  const dockProbeRef = useRef(null)
  const [box, setBox] = useState({ w: 0, h: 0, dock: 0 })
  const [cellH, setCellH] = useState(CELL_H_GUESS)
  const [page, setPage] = useState(0)
  const pageRef = useRef(0)

  useLayoutEffect(() => {
    const el = scrollerRef.current
    if (!el) return undefined
    const measure = () =>
      setBox({ w: el.clientWidth, h: el.clientHeight, dock: dockProbeRef.current?.offsetHeight ?? 0 })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const plan = useMemo(
    () => (box.w ? planPages(items, pageGroups, box, cellH) : null),
    [items, pageGroups, box, cellH],
  )
  const pages = plan?.pages ?? [items.map((it) => it.id)]
  const pageCount = pages.length
  const byId = useMemo(() => Object.fromEntries(items.map((it) => [it.id, it])), [items])

  // The tallest item (labels can wrap to two lines) sets the row height for the next plan.
  useLayoutEffect(() => {
    const els = scrollerRef.current?.querySelectorAll('[data-desk-cell]:not([data-logo]) > *') ?? []
    const h = Math.max(0, ...[...els].map((el) => el.offsetHeight))
    if (h && Math.abs(h - cellH) > 2) setCellH(h)
  }, [box.w, box.h, pageCount, items.length, cellH])

  const goTo = useCallback((i, behavior = 'smooth') => {
    const el = scrollerRef.current
    if (!el) return
    const target = Math.max(0, Math.min(i, Math.round(el.scrollWidth / el.clientWidth) - 1))
    el.scrollTo({ left: target * el.clientWidth, behavior })
  }, [])

  // Keep the current page in view when the size or page count changes (rotation, Accept).
  useLayoutEffect(() => {
    const last = pageCount - 1
    if (pageRef.current > last) {
      pageRef.current = last
      setPage(last)
    }
    goTo(pageRef.current, 'instant')
  }, [box.w, pageCount, goTo])

  const onScroll = () => {
    const el = scrollerRef.current
    if (!el?.clientWidth) return
    const i = Math.round(el.scrollLeft / el.clientWidth)
    if (i !== pageRef.current) {
      pageRef.current = i
      setPage(i)
    }
  }

  // A mouse wheel turns pages (horizontal trackpad swipes scroll natively).
  useEffect(() => {
    const el = scrollerRef.current
    if (!el || pageCount < 2) return undefined
    let acc = 0
    let lockedUntil = 0
    const onWheel = (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      e.preventDefault()
      if (performance.now() < lockedUntil) return
      acc += e.deltaY
      if (Math.abs(acc) < 40) return
      goTo(pageRef.current + Math.sign(acc))
      acc = 0
      lockedUntil = performance.now() + 450
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [pageCount, goTo])

  // ── Moving items around their page ────────────────────────────────────────────────────────────
  /** Saved nudges (fractions of the page) and what is applied now (px, kept inside the page). */
  const [offsets, setOffsets] = useState(readFlowOffsets)
  const [applied, setApplied] = useState({})
  const [lifted, setLifted] = useState(null)
  const appliedRef = useRef(applied)
  useLayoutEffect(() => {
    appliedRef.current = applied
  }, [applied])
  const boxRef = useRef(box)
  useLayoutEffect(() => {
    boxRef.current = box
  }, [box])
  const suppressClickRef = useRef(false)
  const dragRef = useRef(null)

  /** Clamp a nudge so the item stays on its page, clear of the dots and Dock. */
  const fitOffset = useCallback((id, dx, dy) => {
    const cell = scrollerRef.current?.querySelector(`[data-desk-cell="${id}"]`)
    const content = cell?.firstElementChild
    const section = cell?.parentElement
    if (!content || !section) return { dx, dy }
    // The nudge on screen right now (it may be mid-transition), so `base` is the item's own slot.
    const m = new DOMMatrixReadOnly(getComputedStyle(cell).transform)
    const cur = { dx: m.m41, dy: m.m42 }
    const r = content.getBoundingClientRect()
    const s = section.getBoundingClientRect()
    const dock = dockProbeRef.current?.offsetHeight ?? 0
    const left = s.left + 4 - (r.left - cur.dx)
    const right = s.right - 4 - (r.right - cur.dx)
    const top = s.top + 4 - (r.top - cur.dy)
    const bottom = s.bottom - dock - DOTS_H - (r.bottom - cur.dy)
    return {
      dx: Math.round(clamp(left, dx, Math.max(left, right))),
      dy: Math.round(clamp(top, dy, Math.max(top, bottom))),
    }
  }, [])

  // Saved nudges → px for this page size (rotation and resizing scale them, then keep them on the page).
  useLayoutEffect(() => {
    if (!box.w || dragRef.current?.active) return
    const next = {}
    for (const id of movable) {
      const o = offsets[id]
      if (o) next[id] = fitOffset(id, o.fx * box.w, o.fy * box.h)
    }
    if (JSON.stringify(next) !== JSON.stringify(appliedRef.current)) setApplied(next)
  }, [box, plan, offsets, movable, fitOffset])

  const beginDrag = useCallback((id, x, y) => {
    const cur = appliedRef.current[id] ?? { dx: 0, dy: 0 }
    dragRef.current = { id, active: true, x0: x, y0: y, dx0: cur.dx, dy0: cur.dy }
    setLifted(id)
  }, [])
  const moveDrag = useCallback(
    (x, y) => {
      const d = dragRef.current
      if (!d?.active) return
      const next = fitOffset(d.id, d.dx0 + x - d.x0, d.dy0 + y - d.y0)
      appliedRef.current = { ...appliedRef.current, [d.id]: next }
      setApplied(appliedRef.current)
    },
    [fitOffset],
  )
  const endDrag = useCallback(() => {
    const d = dragRef.current
    dragRef.current = null
    if (!d?.active) return
    suppressClickRef.current = true
    setTimeout(() => {
      suppressClickRef.current = false
    }, 400)
    setLifted(null)
    const a = appliedRef.current[d.id]
    const { w, h } = boxRef.current
    if (!a || !w) return
    saveFlowOffset(d.id, a.dx, a.dy, w, h)
    setOffsets((o) => ({ ...o, [d.id]: { fx: a.dx / w, fy: a.dy / h } }))
  }, [])

  // Touch: hold to pick up, so a swipe that starts on an item still turns the page.
  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return undefined
    let timer = 0
    const onStart = (e) => {
      const cell = e.target.closest?.('[data-movable]')
      if (!cell || e.touches.length !== 1) return
      const t = e.touches[0]
      dragRef.current = { id: cell.dataset.deskCell, active: false, sx: t.clientX, sy: t.clientY }
      clearTimeout(timer)
      timer = setTimeout(() => {
        const d = dragRef.current
        if (d && !d.active) beginDrag(d.id, d.sx, d.sy)
      }, HOLD_MS)
    }
    const onMove = (e) => {
      const d = dragRef.current
      if (!d) return
      const t = e.touches[0]
      if (d.active) {
        e.preventDefault()
        moveDrag(t.clientX, t.clientY)
      } else if (Math.hypot(t.clientX - d.sx, t.clientY - d.sy) > MOVE_PX) {
        clearTimeout(timer)
        dragRef.current = null
      }
    }
    const onEnd = () => {
      clearTimeout(timer)
      endDrag()
    }
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      clearTimeout(timer)
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [beginDrag, moveDrag, endDrag])

  // Mouse (a narrow desktop window): drag straight away, as on the desktop.
  const onMouseDown = (e) => {
    if (e.button !== 0) return
    const cell = e.target.closest?.('[data-movable]')
    if (!cell) return
    const id = cell.dataset.deskCell
    const sx = e.clientX
    const sy = e.clientY
    let started = false
    const onMove = (ev) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) <= MOVE_PX) return
        started = true
        beginDrag(id, sx, sy)
      }
      moveDrag(ev.clientX, ev.clientY)
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      endDrag()
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  // ── Dots: tap one, or drag along them to scrub through the pages ─────────────────────────────
  const dotsRef = useRef(null)
  const dotDragRef = useRef(false)
  const dotAt = (clientX) => {
    const dots = [...(dotsRef.current?.querySelectorAll('[data-dot]') ?? [])]
    let best = 0
    let bestD = Infinity
    dots.forEach((d, i) => {
      const r = d.getBoundingClientRect()
      const dist = Math.abs(clientX - (r.left + r.width / 2))
      if (dist < bestD) {
        bestD = dist
        best = i
      }
    })
    return best
  }
  const onDotsDown = (e) => {
    if (e.button !== 0) return
    dotDragRef.current = true
    e.currentTarget.setPointerCapture?.(e.pointerId)
    goTo(dotAt(e.clientX))
  }
  const onDotsMove = (e) => {
    if (!dotDragRef.current) return
    const i = dotAt(e.clientX)
    if (i !== pageRef.current) {
      pageRef.current = i
      setPage(i)
      goTo(i)
    }
  }
  const onDotsUp = () => {
    dotDragRef.current = false
  }

  const dotOn = uiTheme === 'dark' ? 'bg-mos-paper' : 'bg-mos-ink'
  const movableSet = new Set(movable)

  return (
    <>
      <div
        ref={scrollerRef}
        className="mos-pager absolute inset-0 flex"
        onScroll={onScroll}
        onMouseDown={onMouseDown}
        onClickCapture={(e) => {
          if (!suppressClickRef.current) return
          e.stopPropagation()
          e.preventDefault()
        }}
      >
        {pages.map((ids, p) => (
          <section
            key={p}
            aria-label={`Desktop, page ${p + 1} of ${pageCount}`}
            className="mos-desk-flow relative h-full w-full shrink-0"
            style={plan ? { gridTemplateColumns: `repeat(${plan.cols}, minmax(0, 1fr))` } : undefined}
          >
            {ids.map((id) => {
              const it = byId[id]
              if (!it) return null
              const isLogo = it.group === 'identity'
              const off = applied[id]
              const isLifted = lifted === id
              return (
                <div
                  key={id}
                  data-desk-cell={id}
                  data-logo={isLogo || undefined}
                  data-movable={movableSet.has(id) || undefined}
                  className={`${isLogo ? 'mos-desk-logo-cell' : ''} ${isLifted ? 'is-lifted' : ''}`}
                  style={{
                    ...(isLogo && plan
                      ? {
                          gridColumn: `${-1 - plan.logoSpanC} / -1`,
                          gridRow: `1 / span ${plan.logoSpanR}`,
                          '--mos-flow-logo-w': `${Math.floor(plan.logoW)}px`,
                        }
                      : null),
                    ...(off || isLifted
                      ? { transform: `translate(${off?.dx ?? 0}px, ${off?.dy ?? 0}px)${isLifted ? ' scale(1.04)' : ''}` }
                      : null),
                  }}
                >
                  {it.node}
                </div>
              )
            })}
          </section>
        ))}
        {/* Measures the Dock's room (--mos-dock-reserve) for the page plan */}
        <div ref={dockProbeRef} aria-hidden className="pointer-events-none invisible absolute h-[var(--mos-dock-reserve)] w-px" />
      </div>

      {pageCount > 1 && !dotsHidden ? (
        <div
          ref={dotsRef}
          role="tablist"
          aria-label="Desktop pages"
          className="mos-pager-dots fixed left-1/2 flex -translate-x-1/2 touch-none select-none items-center px-2"
          onPointerDown={onDotsDown}
          onPointerMove={onDotsMove}
          onPointerUp={onDotsUp}
          onPointerCancel={onDotsUp}
          onClick={(e) => e.stopPropagation()}
        >
          {pages.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              data-dot
              aria-selected={i === page}
              aria-label={`Page ${i + 1} of ${pageCount}`}
              className="flex h-6 w-6 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-mos-accent"
              onClick={() => goTo(i)}
            >
              <span
                className={`block h-[7px] w-[7px] rounded-full transition-opacity duration-200 ${dotOn} ${
                  i === page ? 'opacity-100' : 'opacity-35'
                }`}
              />
            </button>
          ))}
        </div>
      ) : null}
    </>
  )
}
