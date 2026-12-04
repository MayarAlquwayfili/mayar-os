import starMono from '../assets/logo/logo-star-mono.png'
import starColor from '../assets/logo/logo-star-color.png'

// Intrinsic sizes of the supplied artwork: every render keeps these proportions.
const ART = {
  mono: { src: starMono, w: 1410, h: 1137 },
  color: { src: starColor, w: 1587, h: 1306 },
}

/**
 * Mayar's star logo. `size` is the rendered height in px; width follows the artwork's own ratio.
 *
 * - `variant="mono"` (menu bar): the monochrome star used as a mask, filled with `currentColor`,
 *   so it reads as ink in light mode and paper in dark mode like the rest of the menu bar.
 *   The shape is the original artwork, unchanged.
 * - `variant="color"` (About card, future screensaver): the coloured star, drawn as supplied.
 */
export default function PersonalLogo({ variant = 'mono', size = 12, className = '' }) {
  const art = ART[variant]
  const box = { height: size, aspectRatio: `${art.w} / ${art.h}` }

  if (variant === 'color') {
    return (
      <img
        src={art.src}
        alt=""
        aria-hidden
        draggable={false}
        width={art.w}
        height={art.h}
        className={`block shrink-0 select-none ${className}`}
        style={{ ...box, width: 'auto' }}
        decoding="async"
      />
    )
  }

  const mask = `url(${art.src}) center / contain no-repeat`
  return (
    <span
      aria-hidden
      className={`block shrink-0 ${className}`}
      style={{ ...box, backgroundColor: 'currentColor', WebkitMask: mask, mask }}
    />
  )
}
