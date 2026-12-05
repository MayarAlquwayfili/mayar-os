import { useEffect } from 'react'

/** A visual viewport this much shorter than the layout viewport means an on-screen keyboard is open. */
const KEYBOARD_MIN_PX = 120

/**
 * Follows the visual viewport (what is actually visible above an on-screen keyboard) and publishes it
 * as CSS variables on <html>, so fixed surfaces can sit in the visible area instead of behind the keys:
 *
 *   --vv-h       visible height
 *   --vv-top     how far iOS has panned the page to keep the focused field in view
 *   --kb-bottom  space below the visible area (the keyboard), measured from the layout viewport's bottom
 *
 * and toggles `html.mos-kb` while a keyboard is open on a touch screen. Desktop browsers never get
 * the class, so nothing changes there.
 */
export function useVisualViewport() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return undefined
    const root = document.documentElement
    let raf = 0
    const apply = () => {
      raf = 0
      const top = Math.max(0, vv.offsetTop)
      const h = vv.height
      const below = Math.max(0, window.innerHeight - top - h)
      root.style.setProperty('--vv-h', `${Math.round(h)}px`)
      root.style.setProperty('--vv-top', `${Math.round(top)}px`)
      root.style.setProperty('--kb-bottom', `${Math.round(below)}px`)
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
      root.classList.toggle('mos-kb', coarse && window.innerHeight - h > KEYBOARD_MIN_PX)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply)
    }
    apply()
    vv.addEventListener('resize', schedule)
    vv.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(raf)
      vv.removeEventListener('resize', schedule)
      vv.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      root.classList.remove('mos-kb')
    }
  }, [])
}
