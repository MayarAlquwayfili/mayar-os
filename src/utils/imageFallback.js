/**
 * Failed images (offline, a blocked or missing file) show a quiet neutral tile instead of the
 * browser's broken-image icon, in the image's own box, so layouts don't jump and nothing else breaks.
 * One capture listener on the document covers every <img> in the app; each image is swapped once.
 */
const FALLBACK_SRC =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">' +
      '<rect width="96" height="96" rx="14" fill="#8a9099" fill-opacity=".16"/>' +
      '<g fill="none" stroke="#8a9099" stroke-opacity=".7" stroke-width="3" stroke-linejoin="round">' +
      '<rect x="28" y="32" width="40" height="32" rx="5"/>' +
      '<path d="M30 60l12-12 9 9 6-6 9 9"/></g>' +
      '<circle cx="58" cy="42" r="3.5" fill="#8a9099" fill-opacity=".7"/>' +
      '</svg>',
  )

export function installImageFallback() {
  document.addEventListener(
    'error',
    (e) => {
      const img = e.target
      if (!(img instanceof HTMLImageElement) || img.dataset.mosFallback) return
      img.dataset.mosFallback = '1'
      img.removeAttribute('srcset')
      img.src = FALLBACK_SRC
    },
    true,
  )
}
