/*
 * Glass consistency check: computed-style snapshot and diff for the Mayar OS glass system.
 *
 * Run it in the browser console of the dev server (npm run dev) before and after a change to
 * src/index.css or the glass classes, in each theme:
 *
 *   1. Paste this file into the console (it defines window.glassSnap and window.glassDiff).
 *   2. glassSnap('before-dark')   // with the theme and windows you want to compare
 *   3. edit the CSS, let Vite hot-reload (no full reload needed; snapshots live in localStorage)
 *   4. paste again if the page reloaded, then glassSnap('after-dark')
 *   5. glassDiff('before-dark', 'after-dark')  // prints only the properties that changed
 *
 * It records every live element with a mos-* class, plus a hidden probe for each glass class so
 * surfaces that only appear on hover (tooltips, cursor tips) are covered too. Colours are
 * normalised so color(srgb …) and rgba(…) spellings of the same value do not show as changes.
 */
;(() => {
  const PROPS = [
    'box-shadow', 'background-color', 'background-image', 'border-top-color', 'border-bottom-color',
    'backdrop-filter', 'color', 'opacity',
  ]
  const PROBES = [
    'mos-glass', 'mos-window', 'mos-card-glass', 'mos-titlebar', 'mos-dock', 'mos-menubar', 'mos-lens',
    'mos-tooltip', 'mos-chip', 'mos-field', 'mos-pill', 'mos-pill-status', 'mos-divider', 'mos-btn',
    'mos-light', 'mos-scrim', 'mos-scrim-frost', 'mos-desk-item mos-desk-selected',
  ]

  const r3 = (n) => +(+n).toFixed(3)
  // color(srgb 0.1 0.2 0.3 / 0.5) and rgba(25, 51, 76, 0.5) -> rgba(25,51,77,0.5)
  const norm = (v) =>
    String(v)
      .replace(/color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)/g, (_, r, g, b, a) =>
        `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${r3(a ?? 1)})`)
      .replace(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/g, (_, r, g, b, a) =>
        `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${r3(a ?? 1)})`)
      .replace(/\s+/g, ' ')

  const path = (el) => {
    const parts = []
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const mos = [...n.classList].filter((c) => c.startsWith('mos-')).join('.')
      const i = n.parentElement ? [...n.parentElement.children].indexOf(n) : 0
      parts.unshift(mos ? `${n.tagName.toLowerCase()}.${mos}` : `${n.tagName.toLowerCase()}:${i}`)
    }
    return parts.join('>')
  }

  const read = (el) => {
    const cs = getComputedStyle(el)
    return Object.fromEntries(PROPS.map((p) => [p, norm(cs.getPropertyValue(p))]))
  }

  window.glassSnap = (name) => {
    const out = { theme: document.documentElement.dataset.theme || 'light', items: {} }
    document.querySelectorAll('[class*="mos-"]').forEach((el) => { out.items[path(el)] = read(el) })
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden'
    document.body.appendChild(host)
    PROBES.forEach((cls) => {
      const el = document.createElement('div')
      el.className = `${cls} border`
      host.appendChild(el)
      out.items[`probe:${cls}`] = read(el)
    })
    host.remove()
    localStorage.setItem(`glass_${name}`, JSON.stringify(out))
    return `${name}: ${Object.keys(out.items).length} entries (${out.theme})`
  }

  window.glassDiff = (a, b) => {
    const A = JSON.parse(localStorage.getItem(`glass_${a}`)).items
    const B = JSON.parse(localStorage.getItem(`glass_${b}`)).items
    const rows = []
    for (const k of Object.keys(A)) {
      if (!B[k]) continue
      for (const p of PROPS) if (A[k][p] !== B[k][p]) rows.push({ element: k.slice(-90), property: p, before: A[k][p], after: B[k][p] })
    }
    const missing = Object.keys(A).filter((k) => !B[k]).length + Object.keys(B).filter((k) => !A[k]).length
    console.table(rows)
    return { changed: rows.length, unmatched: missing, rows }
  }
})()
