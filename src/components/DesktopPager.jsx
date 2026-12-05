import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

/** Desk item footprint (DESKTOP_ITEM_FRAME_BASE in App.jsx is 132px wide). */
const CELL_W = 132
/** Starting guess for an item's height; the real one is measured after the first render. */
const CELL_H_GUESS = 140
/** Room for the page dots between the items and the Dock (matches .mos-pager-dots in index.css). */
const DOTS_H = 40
/** Full-name logo artwork ratio (IdentityNameSticker). */
const LOGO_RATIO = 19250 / 17603
const LOGO_MAX_W = 270

const clamp = (min, v, max) => Math.min(max, Math.max(min, v))

/**
 * Plans the pages. Each entry of `pageGroups` opens a new page (page 1: the name logo and the CV,
 * page 2: Brewcha and Side B, then the shared folders once they appear). A group that does not fit
 * the screen continues on the next page. The name logo sits in the bottom-right corner of its page,
 * sized to the space.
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
  // The status toggle owns the first row of the logo's page, so the logo keeps below it.
  const logoRows = items.some((it) => it.wide) ? Math.max(1, rows - 1) : rows
  const maxLogoH = logoRows * cellH + (logoRows - 1) * rowGap
  const logoW = Math.max(0, Math.min(LOGO_MAX_W, areaW, maxLogoH / LOGO_RATIO))
  const logoSpanR = Math.min(logoRows, Math.max(1, Math.ceil((logoW * LOGO_RATIO + rowGap) / (cellH + rowGap))))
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
      // A full-page item (the stickers) has a page of its own.
      if (items.find((it) => it.id === id)?.fullPage) {
        page = { ids: [id], free: 0 }
        pages.push(page)
        continue
      }
      const isLogo = items.find((it) => it.id === id)?.group === 'identity'
      // A wide item (the status toggle) takes a whole row.
      const isWide = items.find((it) => it.id === id)?.wide
      const need = isLogo ? logoSpanC * logoSpanR : isWide ? cols : 1
      if (!page || page.free < need) {
        page = { ids: [], free: perPage }
        pages.push(page)
      }
      page.ids.push(id)
      page.free -= need
    }
  }
  return { cols, rows, logoW, logoSpanC, logoSpanR, pages: pages.map((p) => p.ids) }
}

/**
 * Flow desktop (below the desktop breakpoint): the desk items on pages swiped horizontally, with page
 * dots above the Dock — the Angel Bite way, still one Mayar OS desktop.
 *
 * - Swipe (or trackpad) moves between pages, snapping to each; a mouse wheel turns pages too.
 * - Dots show the current page; tap a dot to go there, or drag along the dots to scrub.
 * - A window sheet covering the desk hides the dots.
 * - Items stay where the page puts them; a tap opens them (free dragging is a desktop thing).
 *
 * `items`: [{ id, group: 'identity' | 'status' | 'projects' | 'shared' | 'stickers', node, fullPage?, wide? }].
 * A `wide` item spans the whole row (the status toggle).
 * A `fullPage` item fills a page by itself and lays itself out (the sticker page).
 */
export default function DesktopPager({ items, pageGroups = [], uiTheme = 'light', dotsHidden = false }) {
  const scrollerRef = useRef(null)
  const dockProbeRef = useRef(null)
  const [box, setBox] = useState({ w: 0, h: 0, dock: 0 })
  const [cellH, setCellH] = useState(CELL_H_GUESS)
  const [page, setPage] = useState(0)
  const pageRef = useRef(0)


  const plan = useMemo(
    () => (box.w ? planPages(items, pageGroups, box, cellH) : null),
    [items, pageGroups, box, cellH],
  )
  const pages = plan?.pages ?? [items.map((it) => it.id)]
  const pageCount = pages.length
  const byId = useMemo(() => Object.fromEntries(items.map((it) => [it.id, it])), [items])

  // Measures the page area, the Dock's room and the tallest item (labels can wrap to two lines;
  // icons and fonts may load late), and again whenever any of them changes size.
  useLayoutEffect(() => {
    const el = scrollerRef.current
    if (!el) return undefined
    const measure = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      const dock = dockProbeRef.current?.offsetHeight ?? 0
      setBox((b) => (b.w === w && b.h === h && b.dock === dock ? b : { w, h, dock }))
      const els = el.querySelectorAll('[data-desk-cell]:not([data-logo]):not([data-wide]) > *')
      const tallest = Math.max(0, ...[...els].map((n) => n.offsetHeight))
      if (tallest) setCellH((c) => (Math.abs(tallest - c) > 2 ? tallest : c))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (dockProbeRef.current) ro.observe(dockProbeRef.current)
    el.querySelectorAll('[data-desk-cell]:not([data-logo]):not([data-wide]) > *').forEach((n) => ro.observe(n))
    document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [items.length, pages.length])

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

  return (
    <>
      <div
        ref={scrollerRef}
        className="mos-pager absolute inset-0 flex"
        onScroll={onScroll}
      >
        {pages.map((ids, p) =>
          ids.length === 1 && byId[ids[0]]?.fullPage ? (
            <section
              key={p}
              aria-label={`Desktop, page ${p + 1} of ${pageCount}`}
              className="mos-desk-flow relative h-full w-full shrink-0"
              style={{ display: 'block' }}
            >
              {byId[ids[0]].node}
            </section>
          ) : (
          <section
            key={p}
            aria-label={`Desktop, page ${p + 1} of ${pageCount}`}
            className="mos-desk-flow relative h-full w-full shrink-0"
            style={
              plan
                ? {
                    gridTemplateColumns: `repeat(${plan.cols}, minmax(0, 1fr))`,
                    // The last row takes the leftover height, so the logo sits just above the dots.
                    gridTemplateRows:
                      plan.rows > 1
                        ? `repeat(${plan.rows - 1}, ${cellH}px) minmax(${cellH}px, 1fr)`
                        : `minmax(${cellH}px, 1fr)`,
                  }
                : undefined
            }
          >
            {ids.map((id) => {
              const it = byId[id]
              if (!it) return null
              const isLogo = it.group === 'identity'
              return (
                <div
                  key={id}
                  data-desk-cell={id}
                  data-logo={isLogo || undefined}
                  data-wide={it.wide || undefined}
                  className={isLogo ? 'mos-desk-logo-cell' : it.wide ? 'mos-desk-status-cell' : undefined}
                  style={
                    isLogo && plan
                      ? {
                          gridColumn: `${-1 - plan.logoSpanC} / -1`,
                          gridRow: `${plan.rows - plan.logoSpanR + 1} / span ${plan.logoSpanR}`,
                          '--mos-flow-logo-w': `${Math.floor(plan.logoW)}px`,
                        }
                      : undefined
                  }
                >
                  {it.node}
                </div>
              )
            })}
          </section>
          ),
        )}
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
