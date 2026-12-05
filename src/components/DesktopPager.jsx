import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

/** Desk item footprint (DESKTOP_ITEM_FRAME_BASE in App.jsx is 132px wide). */
const CELL_W = 132
/** Starting guess for an item's height; the real one is measured after the first render. */
const CELL_H_GUESS = 140
/** Room for the page dots between the items and the Dock. */
const DOTS_H = 28
/** Full-name logo artwork ratio (IdentityNameSticker). */
const LOGO_RATIO = 2441 / 2248
const LOGO_MAX_W = 270

const clamp = (min, v, max) => Math.min(max, Math.max(min, v))

/**
 * Plans the pages: as many desk items as fit the visible desktop (between the menu bar and the Dock)
 * go on a page; the rest continue on the next page to the right. The name logo opens page 1 in its
 * top-right corner, sized to the space. A group (the shared folders) starts a fresh page rather than
 * being split, when it would fit on one.
 *
 * The spacing here mirrors .mos-desk-flow in index.css (same clamp() values).
 */
function planPages(items, box, cellH) {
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

  const logo = items.find((it) => it.group === 'identity')
  const rest = items.filter((it) => it.group !== 'identity')
  const perPage = cols * rows
  const pages = [{ ids: logo ? [logo.id] : [], free: perPage - (logo ? logoSpanC * logoSpanR : 0) }]
  let prevGroup = null
  for (const it of rest) {
    let page = pages[pages.length - 1]
    if (it.group !== prevGroup) {
      const groupSize = rest.filter((r) => r.group === it.group).length
      if (prevGroup !== null && groupSize > page.free && groupSize <= perPage) {
        page = { ids: [], free: perPage }
        pages.push(page)
      }
      prevGroup = it.group
    }
    if (page.free <= 0) {
      page = { ids: [], free: perPage }
      pages.push(page)
    }
    page.ids.push(it.id)
    page.free -= 1
  }
  return { cols, logoW, logoSpanC, logoSpanR, pages: pages.map((p) => p.ids) }
}

/**
 * Flow desktop (below the desktop breakpoint): the same desk items, laid out page by page and swiped
 * horizontally, with page dots above the Dock — the Angel Bite way, still one Mayar OS desktop.
 *
 * - Swipe (or trackpad) moves between pages, snapping to each; a mouse wheel turns pages too.
 * - Dots show the current page; tap a dot to go there, or drag along the dots to scrub.
 * - One page (everything fits, e.g. a tablet) shows no dots; nor does a window sheet covering the desk.
 *
 * `items`: [{ id, group: 'identity' | 'projects' | 'shared', node }] in reading order.
 */
export default function DesktopPager({ items, uiTheme = 'light', dotsHidden = false }) {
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
    () => (box.w ? planPages(items, box, cellH) : null),
    [items, box, cellH],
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

  // Dots: tap one, or drag along them to scrub through the pages.
  const dotsRef = useRef(null)
  const dragRef = useRef(false)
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
    dragRef.current = true
    e.currentTarget.setPointerCapture?.(e.pointerId)
    goTo(dotAt(e.clientX))
  }
  const onDotsMove = (e) => {
    if (!dragRef.current) return
    const i = dotAt(e.clientX)
    if (i !== pageRef.current) {
      pageRef.current = i
      setPage(i)
      goTo(i)
    }
  }
  const onDotsUp = () => {
    dragRef.current = false
  }

  const dotOn = uiTheme === 'dark' ? 'bg-mos-paper' : 'bg-mos-ink'

  return (
    <>
      <div ref={scrollerRef} className="mos-pager absolute inset-0 flex" onScroll={onScroll}>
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
              return (
                <div
                  key={id}
                  data-desk-cell
                  data-logo={isLogo || undefined}
                  className={isLogo ? 'mos-desk-logo-cell' : undefined}
                  style={
                    isLogo && plan
                      ? {
                          gridColumn: `${-1 - plan.logoSpanC} / -1`,
                          gridRow: `1 / span ${plan.logoSpanR}`,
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
              className="flex h-6 w-6 items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-mos-accent rounded-full"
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
