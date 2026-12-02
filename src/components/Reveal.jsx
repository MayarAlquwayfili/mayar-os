import { motion } from 'framer-motion'

/**
 * Shared scroll-reveal presets (framer-motion `whileInView`), first used by the
 * Digital Payments Research case study. Reveals play once when they enter view.
 */
const EASE = [0.22, 1, 0.36, 1]

/** Subtle fade-up for text blocks and photos. */
const fade = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.1 },
  transition: { duration: 0.45, ease: EASE },
}

/** Phone mockups rise into place, echoing the docked phones in Qaffatek / RECLAB. */
const screenRise = {
  initial: { opacity: 0, y: 40 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.7, ease: EASE },
}

export function FadeBlock({ className = '', delay = 0, children }) {
  return (
    <motion.div
      {...fade}
      transition={{ ...fade.transition, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function ScreenReveal({ className = '', delay = 0, children }) {
  return (
    <motion.div
      {...screenRise}
      transition={{ ...screenRise.transition, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
