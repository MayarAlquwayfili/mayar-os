import { useId, useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'

/** A press that travelled further than this was a drag of the desk item, not a click. */
const DRAG_SLOP_PX = 6

/**
 * Mayar's professional status: one expandable toggle on the desktop, after the Angel Bite widget.
 * Collapsed, a compact glass bar with the status, a live dot and a chevron; a click on the bar opens
 * the details underneath, another click folds them away. On the free desktop the whole toggle drags
 * like the folders (a drag never toggles it); on phones and tablets it sits on the first page.
 * Glass: the shared window glass (.mos-card-glass); shape and dot: .mos-status* in src/index.css.
 */
export default function StatusToggle() {
  const [open, setOpen] = useState(false)
  const reduceMotion = useReducedMotion()
  const bodyId = useId()
  const pressRef = useRef(null)

  const onClick = (e) => {
    // Keyboard (Enter / Space) has no pointer press to compare with.
    const p = pressRef.current
    if (e.detail !== 0 && p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > DRAG_SLOP_PX) return
    setOpen((o) => !o)
  }

  return (
    <div className="mos-card-glass mos-status" data-open={open || undefined}>
      <button
        type="button"
        className="mos-status__head"
        aria-expanded={open}
        aria-controls={bodyId}
        onPointerDown={(e) => {
          pressRef.current = { x: e.clientX, y: e.clientY }
        }}
        onClick={onClick}
      >
        <span className="mos-status__dot" aria-hidden />
        <span className="mos-status__title">Open to Product Design roles</span>
        <svg className="mos-status__chevron" viewBox="0 0 13 7" width="13" height="7" aria-hidden>
          <path d="M1 1l5.5 5L12 1" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="body"
            id={bodyId}
            className="mos-status__body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 38, opacity: { duration: 0.18 } }}
          >
            <div className="mos-status__content">
              <p className="mos-status__lead">Exploring the intersection of business, design, and technology.</p>
              <dl className="mos-status__facts">
                <dt>Remote:</dt>
                <dd>Worldwide</dd>
                <dt>On-site / Hybrid:</dt>
                <dd>Riyadh, Saudi Arabia</dd>
              </dl>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
