import { useEffect } from 'react'

/**
 * Cursor-following glare for glass surfaces.
 * One rAF-throttled pointermove listener writes the pointer position, relative to each
 * [data-glare] element, into --mx / --my; `.mos-glare::after` in index.css draws the ring.
 */
export function useGlare(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    let x = window.innerWidth / 2
    let y = -240
    let raf = 0
    const paint = () => {
      raf = 0
      for (const el of document.querySelectorAll('[data-glare]')) {
        const r = el.getBoundingClientRect()
        el.style.setProperty('--mx', `${x - r.left}px`)
        el.style.setProperty('--my', `${y - r.top}px`)
      }
    }
    const onMove = (e) => {
      x = e.clientX
      y = e.clientY
      if (!raf) raf = requestAnimationFrame(paint)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    paint()
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [enabled])
}
