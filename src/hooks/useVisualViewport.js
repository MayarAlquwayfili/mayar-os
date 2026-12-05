import { useEffect } from 'react'

/** A visual viewport this much shorter than the full screen means an on-screen keyboard is open. */
const KEYBOARD_MIN_PX = 120

const isTextField = (el) =>
  !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))

/** Height of the page with no keyboard, captured while no field has focus. */
let stableH = typeof window !== 'undefined' ? window.innerHeight : 0

/**
 * How much of the screen an on-screen keyboard covers (0 when none, and always 0 on fine pointers).
 *
 * iOS Safari shrinks window.innerHeight together with the visual viewport while its keyboard is
 * open, so the keyboard is measured against the height captured before it opened, not innerHeight.
 */
export function keyboardInset() {
  const vv = window.visualViewport
  if (!vv || !(window.matchMedia?.('(pointer: coarse)').matches ?? false)) return 0
  const kb = stableH - vv.height
  return kb > KEYBOARD_MIN_PX ? Math.round(kb) : 0
}

/**
 * On-screen keyboard handling for touch screens: the keyboard lies over the bottom of the screen and
 * the page stays where it is.
 *
 * When a field gets focus, iOS scrolls the whole document to bring it above the keyboard — even with
 * html and body at overflow: hidden — which moves every element, fixed ones included (scrollY and
 * visualViewport.offsetTop both jump by the keyboard height), and it shrinks innerHeight, which
 * shrinks anything sized to the viewport. Mayar OS never scrolls as a page, so:
 *   - the document scroll is put back to 0 whenever a keyboard is open (unless pinch-zoomed);
 *   - the app is sized to the stable height (--app-h), so nothing reflows under the keyboard;
 *   - fields that would be covered lift themselves (see LockScreen), nothing else moves.
 *
 * Publishes on <html>:
 *   --app-h      full screen height without a keyboard (touch screens)
 *   --kb-bottom  how much of the screen the keyboard covers
 *   .mos-kb      while a keyboard is open (touch screens only, so desktop browsers never change)
 */
export function useVisualViewport() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return undefined
    const root = document.documentElement
    let raf = 0
    const apply = () => {
      raf = 0
      // Re-capture the full height whenever no field is focused (rotation, browser bars).
      if (!isTextField(document.activeElement)) stableH = Math.max(window.innerHeight, root.clientHeight)
      const kb = keyboardInset()
      const zoomed = vv.scale > 1.01
      if (kb && !zoomed && (window.scrollY !== 0 || window.scrollX !== 0)) window.scrollTo(0, 0)
      root.style.setProperty('--app-h', `${Math.round(stableH)}px`)
      root.style.setProperty('--kb-bottom', `${kb}px`)
      root.classList.toggle('mos-kb', kb > 0)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply)
    }
    // Scroll events are pinned synchronously so the page never paints shifted.
    const onScroll = () => {
      if (keyboardInset() && vv.scale <= 1.01 && window.scrollY !== 0) window.scrollTo(0, 0)
      schedule()
    }
    apply()
    vv.addEventListener('resize', schedule)
    vv.addEventListener('scroll', onScroll)
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('focusin', schedule)
    document.addEventListener('focusout', schedule)
    return () => {
      cancelAnimationFrame(raf)
      vv.removeEventListener('resize', schedule)
      vv.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('focusin', schedule)
      document.removeEventListener('focusout', schedule)
      root.classList.remove('mos-kb')
    }
  }, [])
}
