import { useEffect, useState } from 'react'
import { FLOW_LAYOUT_MAX_WIDTH_PX, SHEET_WINDOW_MAX_WIDTH_PX } from '../constants/layout'

function readViewport() {
  if (typeof window === 'undefined') {
    return { width: 1440, height: 900, coarse: false, flow: false, sheets: false }
  }
  const width = window.innerWidth
  const height = window.innerHeight
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const flow = width <= FLOW_LAYOUT_MAX_WIDTH_PX
  return { width, height, coarse, flow, sheets: width <= SHEET_WINDOW_MAX_WIDTH_PX || (coarse && flow) }
}

/**
 * The one viewport model behind every screen size, from small phones to wide desktops.
 *
 * - `flow`: below the desktop breakpoint the desktop items flow into a responsive grid that scrolls
 *   (sizes and columns come from CSS, index.css `.mos-flow`); at and above it, free placement as before.
 * - `sheets`: windows fill the screen between the menu bar and the Dock (narrow screens, or touch in flow).
 *
 * Toggles `html.mos-flow` so CSS (and portals) can follow; the desktop never gets the class.
 */
export function useViewport() {
  const [vp, setVp] = useState(readViewport)
  useEffect(() => {
    const apply = () => setVp(readViewport())
    window.addEventListener('resize', apply)
    window.addEventListener('orientationchange', apply)
    const mq = window.matchMedia?.('(pointer: coarse)')
    mq?.addEventListener?.('change', apply)
    return () => {
      window.removeEventListener('resize', apply)
      window.removeEventListener('orientationchange', apply)
      mq?.removeEventListener?.('change', apply)
    }
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('mos-flow', vp.flow)
  }, [vp.flow])
  return vp
}
