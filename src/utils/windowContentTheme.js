/**
 * Shared theme class fragments (Light / Dark uiTheme) — Pixel Pop.
 * All colours resolve to the central tokens in src/index.css (--color-mos-*).
 *
 * Accent roles:
 *  - Accent (hot pink #F446A1; deep pink #C2186F as text on light): interactive only — buttons, focus,
 *    open/active indicators, links, checks.
 *  - Periwinkle role (sky blue #79BFE0): informational chips (status pills), soft tints.
 *  - Lime role (cyan #4CBBDC): the "live" dot. Tomato role (hot pink): close light. Butter role (lemon #FFF25C): selection / hover.
 */

/* CSS vars, so inline styles follow the theme's tokens */
const ACCENT_LIGHT = 'var(--color-mos-accent-text)'
const ACCENT_DARK = 'var(--color-mos-accent-night)'

/** Tailwind class fragments for interactive accent UI (buttons, pulses; informational chips use contentTokens.pill*). */
export function accentTokens(uiTheme) {
  const dark = uiTheme === 'dark'
  return {
    hex: dark ? ACCENT_DARK : ACCENT_LIGHT,
    /** Labels on accent fills — black on hot pink (5.4:1) in both themes */
    textOnAccent: dark ? 'text-mos-on-accent-night' : 'text-mos-on-accent',
    btnSolid: dark ? 'mos-btn bg-mos-accent-night' : 'mos-btn bg-mos-accent',
    btnTint: dark ? 'mos-chip bg-mos-accent-night/15' : 'mos-chip bg-mos-accent/10',
    borderAccent: dark ? 'border-mos-accent-night/40' : 'border-mos-accent/35',
    borderAccentSoft: dark ? 'border-mos-accent-night/25' : 'border-mos-accent/20',
    ringAccentTop: dark ? 'border-t-2 border-t-mos-accent-night' : 'border-t-2 border-t-mos-accent',
    spinnerRingAccent: dark ? 'border-t-mos-accent-night' : 'border-t-mos-accent',
    pulseDot: dark ? 'bg-mos-accent-night' : 'bg-mos-accent',
    focusRing: dark ? 'focus-visible:ring-mos-accent-night' : 'focus-visible:ring-mos-accent',
    /** "Live" indicator — lime with a hairline so it reads on light surfaces */
    liveDot: dark ? 'bg-mos-lime' : 'bg-mos-lime ring-1 ring-mos-ink/30',
  }
}

export function windowChrome(uiTheme) {
  const dark = uiTheme === 'dark'
  return {
    // Glass (fill, blur, rim, shadow, title-bar fill and divider) comes only from .mos-window /
    // .mos-titlebar / .mos-win-body in src/index.css; these classes add text colour and border widths.
    shell: dark ? 'mos-window mos-win-glare border text-mos-paper' : 'mos-window mos-win-glare border text-mos-ink',
    titleBar: 'mos-titlebar border-b',
    body: 'mos-win-body',
    bodyImagePreview: dark ? 'bg-mos-night-2' : 'bg-mos-paper',
  }
}

/** Tailwind class fragments for explicit theme-aware content (small components). */
export function contentTokens(uiTheme) {
  const dark = uiTheme === 'dark'
  return {
    surface: dark ? 'mos-win-surface bg-mos-ink' : 'mos-win-surface bg-mos-surface',
    surfaceAlt: dark ? 'bg-mos-raised' : 'bg-mos-paper',
    /** Primary body / headings */
    text: dark ? 'text-mos-paper' : 'text-mos-ink',
    /** Secondary labels, dates, supporting lines */
    textMuted: dark ? 'text-mos-paper/70' : 'text-mos-slate',
    /** Meta / tertiary */
    textSubtle: dark ? 'text-mos-ash' : 'text-mos-slate',
    /** Emphasis titles — same as primary, never pure black */
    textStrong: dark ? 'text-mos-paper' : 'text-mos-ink',
    border: dark ? 'border-mos-paper/10' : 'border-mos-ink/10',
    borderMuted: dark ? 'border-mos-paper/15' : 'border-mos-ink/15',
    /** Status labels — sky blue, informational (.mos-pill-status in src/index.css) */
    pillStatus: 'mos-chip mos-pill-status border',
    /** Tools, roles, tech tags — neutral pill (.mos-pill in src/index.css) */
    pillDefault: 'mos-chip mos-pill border',
    /** Minimal scrollbars (.mos-scroll / .mos-scroll-thin in src/index.css) */
    scrollRoot: 'mos-scroll',
    scrollRootThin: 'mos-scroll-thin',
    /** Remap Tailwind gray utilities inside Mac window bodies (Light + Dark) */
    contentProse: dark ? 'window-content-dark' : 'window-content-light',

    /** Content accent — checklists, selection chrome, CV bullets (pink) */
    contentAccentHex: dark ? ACCENT_DARK : ACCENT_LIGHT,
    contentAccentText: dark ? 'text-mos-accent-night' : 'text-mos-accent-text',
    contentAccentTintBg: dark ? 'bg-mos-accent-night/12' : 'bg-mos-accent/[0.07]',
    contentAccentTintBorder: dark ? 'border-mos-accent-night/30' : 'border-mos-accent/25',
    /** CV / custom ::before list dot */
    contentAccentBulletBefore: dark ? 'before:bg-mos-accent-night' : 'before:bg-mos-accent',
  }
}
