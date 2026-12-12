/**
 * Tailwind 3.4.17 — the same engine the site used from the Play CDN, now compiled at build time
 * (postcss.config.js), so the site no longer depends on cdn.tailwindcss.com.
 * Pixel Pop: each palette token (defined once in src/index.css :root, switched per theme) is a colour
 * here, so bg-mos-*, text-mos-*, border-mos-*, ring-mos-* and opacity modifiers (bg-mos-accent/15) work.
 */
const MOS_TOKENS = [
  'paper', 'mist', 'surface', 'ink', 'slate', 'night', 'night-2', 'raised', 'ash', 'accent', 'accent-night',
  'periwinkle', 'tomato', 'lime', 'butter', 'dusk', 'on-accent', 'on-accent-night', 'accent-text', 'amber',
  'glow-night', 'glow', 'signature', 'signature-night', 'protocol', 'protocol-night', 'term-path',
  'term-path-night', 'term-hi', 'term-hi-night',
]

const mos = (n) => `color-mix(in srgb, var(--color-mos-${n}) calc(<alpha-value> * 100%), transparent)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { mos: Object.fromEntries(MOS_TOKENS.map((n) => [n, mos(n)])) },
    },
  },
}
