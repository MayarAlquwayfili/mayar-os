import { useEffect } from 'react'

/** A visual viewport this much shorter than the layout viewport means an on-screen keyboard is open. */
const KEYBOARD_MIN_PX = 120

/**
 * On-screen keyboard handling for touch screens: the keyboard lies over the bottom of the screen and
 * the page stays where it is.
 *
 * iOS Safari does not resize the page for its keyboard; it scrolls the whole page up to bring the
 * focused field into view, which shifts every element, fixed ones included. Mayar OS never scrolls as
 * a page (html and body are overflow: hidden), so while a keyboard is open any such shift is undone
 * at once (unless the visitor has pinch-zoomed). Fields near the bottom lift themselves instead.
 *
 * Publishes on <html>:
 *   --vv-h       visible height above the keyboard
 *   --kb-bottom  how much of the screen the keyboard covers
 *   .mos-kb      while a keyboard is open (touch screens only, so desktop browsers never change)
 */
export function useVisualViewport() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return undefined
    const root = document.documentElement
    const coarse = () => window.matchMedia?.('(pointer: coarse)').matches ?? false
    let raf = 0
    const apply = () => {
      raf = 0
      const open = coarse() && window.innerHeight - vv.height > KEYBOARD_MIN_PX
      const zoomed = vv.scale > 1.01
      if (open && !zoomed && (window.scrollY !== 0 || vv.offsetTop > 0)) window.scrollTo(0, 0)
      const top = zoomed ? Math.max(0, vv.offsetTop) : 0
      root.style.setProperty('--vv-h', `${Math.round(vv.height)}px`)
      root.style.setProperty('--kb-bottom', `${Math.round(Math.max(0, window.innerHeight - top - vv.height))}px`)
      root.classList.toggle('mos-kb', open)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply)
    }
    apply()
    vv.addEventListener('resize', schedule)
    vv.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      vv.removeEventListener('resize', schedule)
      vv.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule)
      root.classList.remove('mos-kb')
    }
  }, [])
}
