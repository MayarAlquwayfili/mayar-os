/**
 * Mayar OS sounds — the approved Pixel Pop set, synthesized live with the Web Audio API (no audio files).
 * Each recipe is the recommended take from the sound direction preview, unchanged:
 *   unlock       Pixel bloom        lock screen opens
 *   windowOpen   Bubble (open)      a window opens
 *   windowClose  Bubble (close)     a window closes
 *   notify       Two-tone chime     Shared Space invitation appears
 *   land         Pop pop pop        the shared folders land on the desktop
 *   confirm      Warm click         Download PDF on the CV
 *   themeLight / themeDark          the Light / Dark switch (the two halves of "To Light, then to Dark")
 *   lock         Power down         back to the lock screen
 *   key          Soft key tap       a character typed in the Terminal (varied per keystroke)
 *
 * Rules: nothing plays before the visitor's first click or key (browser autoplay policy; the audio is
 * primed on that gesture), nothing plays while the tab is hidden, the same sound never repeats within
 * 150 ms (key taps: 30 ms, and each is shorter than that, so taps never pile up). Muted devices
 * (e.g. the iPhone silent switch) mute it. Every failure is silent: sound is never the only signal.
 */

/** The preview's default volume (60% on its slider, curved: 0.6 ** 1.6). */
const MASTER_GAIN = 0.44
const REPEAT_GAP_MS = 150
/** A sound waiting for audio to start is dropped if that takes longer than this. */
const LATE_LIMIT_MS = 250
/** Key taps follow typing speed; each lasts about 25 ms, so even fast typing never overlaps. */
const KEY_GAP_MS = 30

const N = (m) => 440 * 2 ** ((m - 69) / 12)

let ctx = null
let master = null
const lastPlayed = new Map()

function audio() {
  if (ctx) return ctx
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 4
  master = ctx.createGain()
  master.gain.value = MASTER_GAIN
  master.connect(comp)
  comp.connect(ctx.destination)
  return ctx
}

function env(g, t, a, v, d) {
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(v, t + a)
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d)
}

function tone(c, out, { f, f2, t = 0, type = 'triangle', a = 0.004, d = 0.12, v = 0.2, lp = 6000, det = 0 }) {
  const osc = c.createOscillator()
  const g = c.createGain()
  const fl = c.createBiquadFilter()
  osc.type = type
  osc.frequency.setValueAtTime(f, t)
  if (f2) osc.frequency.exponentialRampToValueAtTime(f2, t + a + d)
  osc.detune.value = det
  fl.type = 'lowpass'
  fl.frequency.value = lp
  osc.connect(fl)
  fl.connect(g)
  g.connect(out)
  env(g, t, a, v, d)
  osc.start(t)
  osc.stop(t + a + d + 0.05)
}

function noise(c, out, { t = 0, d = 0.025, v = 0.2, bp = 2500, q = 1.2, seed = 7 }) {
  const len = Math.ceil(c.sampleRate * (d + 0.02))
  const buf = c.createBuffer(1, len, c.sampleRate)
  const ch = buf.getChannelData(0)
  let s = seed
  for (let i = 0; i < len; i++) {
    s = (s * 16807) % 2147483647
    ch[i] = s / 1073741823.5 - 1
  }
  const src = c.createBufferSource()
  const fl = c.createBiquadFilter()
  const g = c.createGain()
  src.buffer = buf
  fl.type = 'bandpass'
  fl.frequency.value = bp
  fl.Q.value = q
  src.connect(fl)
  fl.connect(g)
  g.connect(out)
  env(g, t, 0.002, v, d)
  src.start(t)
}

function echo(c, out, { time = 0.13, fb = 0.28, mix = 0.3, lp = 3200 } = {}) {
  const inp = c.createGain()
  const dl = c.createDelay(1)
  const fbg = c.createGain()
  const wet = c.createGain()
  const fl = c.createBiquadFilter()
  dl.delayTime.value = time
  fbg.gain.value = fb
  wet.gain.value = mix
  fl.type = 'lowpass'
  fl.frequency.value = lp
  inp.connect(out)
  inp.connect(dl)
  dl.connect(fl)
  fl.connect(fbg)
  fbg.connect(dl)
  fl.connect(wet)
  wet.connect(out)
  return inp
}

const RECIPES = {
  unlock(c, o, t) {
    const e = echo(c, o, { time: 0.11, fb: 0.25, mix: 0.25 })
    ;[84, 88, 91].forEach((m, i) => tone(c, o, { f: N(m), t: t + i * 0.06, d: 0.18, v: 0.2, lp: 5000 }))
    tone(c, e, { f: N(96), t: t + 0.2, type: 'sine', d: 0.28, v: 0.06 })
  },
  windowOpen(c, o, t) {
    tone(c, o, { f: 520, f2: 880, t, type: 'sine', d: 0.11, v: 0.16, lp: 4000 })
  },
  windowClose(c, o, t) {
    tone(c, o, { f: 760, f2: 420, t, type: 'sine', d: 0.09, v: 0.12, lp: 4000 })
  },
  notify(c, o, t) {
    const e = echo(c, o, { time: 0.14, fb: 0.25, mix: 0.3 })
    tone(c, e, { f: N(88), t, d: 0.16, v: 0.2 })
    tone(c, e, { f: N(95), t: t + 0.09, d: 0.3, v: 0.18 })
  },
  land(c, o, t) {
    ;[79, 76, 72].forEach((m, i) => {
      tone(c, o, { f: N(m), f2: N(m) * 0.85, t: t + i * 0.11, type: 'sine', d: 0.09, v: 0.2, lp: 5000 })
      noise(c, o, { t: t + i * 0.11, d: 0.012, v: 0.08, bp: 3500 })
    })
  },
  confirm(c, o, t) {
    noise(c, o, { t, d: 0.015, v: 0.24, bp: 1800 })
    tone(c, o, { f: N(93), t: t + 0.025, d: 0.06, v: 0.11 })
  },
  themeLight(c, o, t) {
    noise(c, o, { t, d: 0.012, v: 0.16, bp: 2000 })
    noise(c, o, { t: t + 0.045, d: 0.012, v: 0.16, bp: 3400 })
    tone(c, o, { f: N(91), t: t + 0.045, type: 'sine', d: 0.04, v: 0.05 })
  },
  themeDark(c, o, t) {
    noise(c, o, { t, d: 0.012, v: 0.16, bp: 3400 })
    noise(c, o, { t: t + 0.045, d: 0.012, v: 0.16, bp: 1800 })
    tone(c, o, { f: N(79), t: t + 0.045, type: 'sine', d: 0.05, v: 0.06 })
  },
  lock(c, o, t) {
    ;[91, 88, 84].forEach((m, i) => tone(c, o, { f: N(m), t: t + i * 0.07, d: 0.14, v: 0.15, lp: 4500 - i * 1200 }))
    tone(c, o, { f: 300, f2: 120, t: t + 0.2, type: 'sine', d: 0.15, v: 0.1, lp: 1200 })
  },
  /**
   * A gentle mechanical key: a short filtered click with a soft low "thock" under it. Pitch, brightness,
   * level and the click's grain shift a little on every keystroke so a run of taps never sounds stamped.
   */
  key(c, o, t) {
    const r = Math.random
    noise(c, o, { t, d: 0.01, v: 0.06 * (0.8 + r() * 0.4), bp: 1900 * (0.85 + r() * 0.3), q: 1.6, seed: 1 + Math.floor(r() * 2e9) })
    tone(c, o, { f: 170 * (0.9 + r() * 0.2), t, type: 'sine', a: 0.002, d: 0.022, v: 0.035 * (0.8 + r() * 0.4), lp: 900 })
  },
}

/** Play one of the sounds above. Never throws. */
export function playSfx(name) {
  try {
    const recipe = RECIPES[name]
    if (!recipe || typeof document === 'undefined' || document.hidden) return
    const now = performance.now()
    if (now - (lastPlayed.get(name) ?? -Infinity) < (name === 'key' ? KEY_GAP_MS : REPEAT_GAP_MS)) return
    const c = audio()
    if (!c) return
    lastPlayed.set(name, now)
    if (c.state === 'running') {
      recipe(c, master, c.currentTime + 0.01)
      return
    }
    // Audio is still starting (this is the visitor's first gesture) or not allowed yet (no gesture so
    // far). Play only if it starts right away; a sound is never queued to play late.
    c.resume()
      .then(() => {
        if (c.state === 'running' && performance.now() - now < LATE_LIMIT_MS) recipe(c, master, c.currentTime + 0.01)
      })
      .catch(() => {})
  } catch {
    /* audio unavailable — silent */
  }
}

/**
 * Prime audio on the visitor's first click, tap or key, as browsers require (and iOS needs the
 * context resumed inside a gesture). Call once at start-up; it removes itself.
 */
export function primeSfxOnFirstGesture() {
  if (typeof window === 'undefined') return
  const done = () => {
    window.removeEventListener('pointerdown', prime, true)
    window.removeEventListener('keydown', prime, true)
  }
  function prime() {
    try {
      const c = audio()
      if (!c) return done()
      if (c.state === 'running') return done()
      c.resume()
        .then(() => {
          if (c.state === 'running') done()
        })
        .catch(() => {})
    } catch {
      done()
    }
  }
  window.addEventListener('pointerdown', prime, true)
  window.addEventListener('keydown', prime, true)
}
