import { useEffect, useRef } from 'react'
import { DEFAULT_VIZ_THEME, VIZ_THEMES } from './vizThemes'

/*
 * Featured Projects visual: a radial field of fine light rays fanning out from a glowing origin at
 * the lower middle of the frame, drawn as four layers:
 *   1. atmosphere  – warm radial glows (pre-rendered sprites) that breathe and lean towards the cursor
 *   2. rays        – hundreds of thin flexible curves (quadratic Béziers), each a small spring system
 *   3. ray points  – particles riding the curves, sliding along them, with crisp cores and soft halos
 *   4. foreground  – a few brighter glowing particles with wider drift and stronger parallax
 *
 * Ray physics: every ray is a branch anchored at the origin with two bend nodes (middle and tip),
 * each displaced perpendicular to the ray and integrated as a damped spring with its own stiffness
 * and damping. A bending-stiffness term couples the nodes, so a push near the tip drags the middle
 * along and a push at the middle whips the tip a moment later. A light coupling to angular
 * neighbours lets disturbances spread a little to adjacent rays. Forces come from:
 *   - a breeze: travelling waves across the fan's angle, so nearby rays sway together but not in sync
 *   - the pointer: a localized push away from it plus a drag along its motion (brushing), weighted
 *     to the nodes nearest the touch point and fading with distance
 *   - taps on touch screens: a short ripple (pointerdown only, so page scrolling is never blocked)
 * Under-damped springs give a brief oscillation and a smooth settle; nothing snaps.
 *
 * Performance: one canvas at up to 2x density, fixed-step integration (sub-stepped at <= 16 ms),
 * no allocations in the loop, ray pieces batched into a few dozen paths per frame (colour x width
 * x alpha buckets with static membership, so nothing flickers between buckets), points batched per
 * colour, glows are pre-rendered sprites (no shadowBlur). Coarse pointers run at ~30fps; nothing
 * runs off screen or in a hidden tab; reduced motion gets a single static frame.
 */

const DENSITY_CAP = 2
const TAU = Math.PI * 2
const COARSE_FRAME = 1000 / 30
const ALPHA_LEVELS = 6
const SEGMENTS = 4
const VARIANTS = 2 // per-ray colour variation: index 0 leans violet, 1 leans blue
const SEED = 20251215
const STEP = 1 / 60 // physics sub-step (seconds)
const MAX_BEND = 46 // px: hard cap on node displacement so nothing can become chaotic

// Deterministic PRNG so the composition is the same on every visit (and every resize rebuild).
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const rgbStr = (c) => c.map((v) => Math.round(v)).join(',')

// Geometry of the fan for a given frame size: origin on the bottom edge, elliptical reach.
function fanGeometry(w, h, cx) {
  const ry = h * 0.86
  // Narrow frames get a proportionally wider fan so the rays still reach towards the edges.
  const rx = Math.min(w * (w < 600 ? 0.56 : 0.46), ry * 1.9)
  return { ox: cx, oy: h * 1.0, rx, ry }
}

function buildField(w, h, geo) {
  const rand = mulberry32(SEED)
  const { rx, ry } = geo
  const rayCount = Math.round(Math.min(440, Math.max(120, (w * h) / 1450)))
  const minA = -Math.PI + 0.07
  const maxA = -0.07
  const span = maxA - minA
  const refLen = Math.max(rx, ry) * 0.55

  // Loose bundles give the fan an organic, uneven density instead of a uniform comb.
  const bundles = Array.from({ length: 14 }, () => minA + rand() * span)
  const rays = []
  for (let i = 0; i < rayCount; i++) {
    let ang
    if (rand() < 0.42) {
      const b = bundles[Math.floor(rand() * bundles.length)]
      ang = b + (rand() + rand() + rand() - 1.5) * 0.09
    } else {
      ang = minA + rand() * span
    }
    ang = Math.min(maxA, Math.max(minA, ang))
    const c = Math.cos(ang), s = Math.sin(ang)
    const reach = 1 / Math.sqrt((c / rx) ** 2 + (s / ry) ** 2)
    const prominent = rand() < 0.16
    const len = reach * (prominent ? 0.72 + rand() * 0.3 : 0.24 + 0.72 * Math.pow(rand(), 0.6))
    // Longer rays are more flexible: lower natural frequency, larger breeze response.
    const lenK = Math.pow(refLen / len, 0.35)
    const f2 = (0.55 + rand() * 0.45) * lenK // tip natural frequency, Hz
    const w2 = TAU * f2
    const w1 = w2 * (1.45 + rand() * 0.3)
    const zeta = 0.16 + rand() * 0.16 // under-damped: a brief, soft oscillation
    rays.push({
      a0: ang, ux: c, uy: s, nx: -s, ny: c,
      len,
      r0: len * (0.02 + rand() * 0.07),
      k1: w1 * w1, k2: w2 * w2, kc: w2 * w2 * (0.5 + rand() * 0.4),
      c1: 2 * zeta * w1, c2: 2 * zeta * w2,
      flex: (len / refLen) * (0.75 + rand() * 0.5),
      // Independent sway on top of the shared breeze (two incommensurate frequencies).
      na: 18 + rand() * 26, nw1: 0.21 + rand() * 0.35, np1: rand() * TAU, nw2: 0.53 + rand() * 0.6, np2: rand() * TAU,
      la: 0.008 + rand() * 0.016, lw: 0.0002 + rand() * 0.0003, lp: rand() * TAU,
      alpha: prominent ? 0.62 + rand() * 0.3 : 0.16 + rand() * 0.36,
      wide: prominent ? 1 : 0,
      variant: rand() < 0.5 ? 0 : 1,
      // Spring state: perpendicular displacement and velocity of the middle (1) and tip (2) nodes.
      q1: 0, v1: 0, q2: 0, v2: 0,
      // Per-frame curve: start, control and end points (quadratic Bézier) and current length.
      sx: 0, sy: 0, qx: 0, qy: 0, ex: 0, ey: 0, cl: len,
      left: -1, right: -1,
    })
  }

  // Angular neighbours, for the light coupling that lets a disturbance spread to adjacent rays.
  const order = rays.map((_, i) => i).sort((a, b) => rays[a].a0 - rays[b].a0)
  for (let k = 0; k < order.length; k++) {
    if (k > 0) rays[order[k]].left = order[k - 1]
    if (k < order.length - 1) rays[order[k]].right = order[k + 1]
  }

  // Points riding the rays: most rays carry an end point, some carry one or two along their length.
  const points = []
  for (let i = 0; i < rays.length; i++) {
    const ray = rays[i]
    const extra = rand() < 0.55 ? (rand() < 0.35 ? 2 : 1) : 0
    const slots = []
    if (rand() < 0.68) slots.push(0.97 + rand() * 0.03)
    for (let k = 0; k < extra; k++) slots.push(0.22 + rand() * 0.7)
    for (const s0 of slots) {
      const outer = s0 > 0.55
      // Inner points draw from the warm half of the palette, outer points from the cool half.
      const pool = outer ? [0, 1, 5] : [2, 3, 4]
      const r = (s0 > 0.95 ? 0.85 : 0.6) + rand() * (ray.wide ? 1.4 : 1.0)
      points.push({
        ray: i,
        s0,
        sa: 0.008 + rand() * 0.018, sw: 0.0002 + rand() * 0.0004, sp: rand() * TAU,
        r,
        halo: r > 1.25,
        pw: 0.0008 + rand() * 0.0012, pp: rand() * TAU,
        band: Math.min(2, Math.floor((ray.alpha + rand() * 0.35) * 2.4)),
        c: pool[Math.floor(rand() * 3)],
        x: 0, y: 0,
      })
    }
  }

  // Foreground: a handful of brighter particles floating within the fan.
  const fgCount = Math.round(Math.max(6, rayCount / 12))
  const fgScale = w < 600 ? 0.7 : 1
  const fg = []
  for (let i = 0; i < fgCount; i++) {
    const ang = minA + 0.15 + rand() * (span - 0.3)
    const c = Math.cos(ang), s = Math.sin(ang)
    const reach = 1 / Math.sqrt((c / rx) ** 2 + (s / ry) ** 2)
    const d = reach * (0.18 + rand() * 0.72)
    fg.push({
      bx: geo.ox + c * d, by: geo.oy + s * d,
      ax: 6 + rand() * 10, ay: 4 + rand() * 8,
      wx: 0.00012 + rand() * 0.00022, wy: 0.00014 + rand() * 0.00022, ph: rand() * TAU,
      r: (1.5 + rand() * 1.4) * fgScale,
      c: Math.floor(rand() * 6),
      depth: 0.8 + rand() * 0.6,
      pw: 0.0006 + rand() * 0.0008, pp: rand() * TAU,
      ox: 0, oy: 0, x: 0, y: 0,
    })
  }
  return { rays, points, fg }
}

function radialSprite(stops, size = 256) {
  const c = document.createElement('canvas')
  c.width = size; c.height = size
  const g = c.getContext('2d')
  const r = size / 2
  const grad = g.createRadialGradient(r, r, 0, r, r, r)
  for (const [at, rgb, a] of stops) grad.addColorStop(at, `rgba(${rgbStr(rgb)},${a})`)
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  return c
}

// Everything that depends on the viz theme or the site's light/dark mode, built once per change.
function createPalette(theme, mode, dpr, small) {
  const dark = mode === 'dark'
  const [outer, mid, inner] = theme.swatches.map(hexToRgb)
  // Dark field: lift colours towards white so hairlines stay visible. Light field: deepen them a
  // touch so thin lines hold their edge against the warm glow instead of washing out.
  const tone = (c) => (dark ? mix(c, [255, 255, 255], 0.26) : mix(c, [20, 14, 60], 0.08))
  const variantTarget = [mid, outer]

  const segStroke = []
  for (let v = 0; v < VARIANTS; v++) {
    for (let k = 0; k < SEGMENTS; k++) {
      // Pink core, violet middle, blue tips: [inner, inner→mid, mid→outer, outer].
      const stops = [inner, mix(inner, mid, 0.6), mix(mid, outer, 0.45), outer]
      const c = mix(stops[k], variantTarget[v], 0.1)
      segStroke.push(`rgb(${rgbStr(tone(c))})`)
    }
  }

  const dotColors = theme.palette.map((c) => tone(c))
  const [warm, warmOuter, core] = theme.halos
  const spriteR = (small ? 8 : 12) * dpr
  const haloR = 4.5 * dpr
  return {
    theme, mode, dpr, dark, small,
    segStroke,
    dotFill: dotColors.map((c) => `rgb(${rgbStr(c)})`),
    lineAlpha: dark ? 0.82 : 0.92,
    atmosphere: radialSprite([[0, warm, 1], [0.4, warm, 0.86], [0.7, warmOuter, 0.4], [1, warmOuter, 0]]),
    midGlow: radialSprite([[0, mid, 0.8], [0.5, mid, 0.22], [1, mid, 0]]),
    coreGlow: radialSprite([[0, core, 1], [0.35, core, 0.42], [1, core, 0]]),
    atmosphereAlpha: dark ? 0.22 : 0.84,
    midAlpha: dark ? 0.14 : 0.1,
    coreAlpha: dark ? 0.4 : 0.52,
    fgSprites: dotColors.map((c) => radialSprite([[0, c, dark ? 0.5 : 0.42], [0.45, c, 0.14], [1, c, 0]], Math.ceil(spriteR * 2))),
    spriteR,
    haloSprites: dotColors.map((c) => radialSprite([[0, c, dark ? 0.55 : 0.4], [0.5, c, 0.12], [1, c, 0]], Math.ceil(haloR * 2))),
    haloR,
  }
}

function InteractiveStripeVisualization({ themeKey = DEFAULT_VIZ_THEME, mode = 'light' }) {
  const canvasRef = useRef(null)
  const themeRef = useRef(VIZ_THEMES[themeKey] || VIZ_THEMES[DEFAULT_VIZ_THEME])
  const modeRef = useRef(mode)
  const redrawRef = useRef(null)

  useEffect(() => {
    themeRef.current = VIZ_THEMES[themeKey] || VIZ_THEMES[DEFAULT_VIZ_THEME]
    modeRef.current = mode
    redrawRef.current?.()
  }, [themeKey, mode])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    const ctx = canvas.getContext('2d')
    const container = canvas.parentElement
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)')
    let w = 0, h = 0, dpr = 1, cx = 0
    let geo = null
    let field = null
    let pal = null
    let rafId = 0
    let lastTime = 0
    let simTime = 0 // seconds of simulated time
    let acc = 0 // physics accumulator (seconds)
    let documentVisible = !document.hidden
    let inView = false
    let reduced = motionQuery.matches
    let interactive = finePointerQuery.matches
    // Pointer target, a lightly smoothed pointer (for a clean velocity), its velocity, and the
    // influence that fades the interaction in and out.
    const ptr = { x: 0, y: 0, inside: false }
    const sp = { x: 0, y: 0, vx: 0, vy: 0 }
    let influence = 0
    // Touch ripple: a short-lived push at the tap position.
    const tap = { x: 0, y: 0, s: 0 }
    // Atmosphere lean, eased separately so the glow drifts slowly behind the pointer.
    const glow = { x: 0, y: 0 }
    // Reused per-frame path buckets: [colour][width][alphaLevel] → flat list of quadratic pieces.
    let buckets = []
    let bucketLen = []

    function setup() {
      const rect = container.getBoundingClientRect()
      const nextDpr = Math.min(window.devicePixelRatio || 1, DENSITY_CAP)
      const nextW = Math.max(rect.width, 240)
      const nextH = Math.max(rect.height, 180)
      // ResizeObserver also fires on observe() and for sub-pixel jitter: only rebuild on a real change.
      if (Math.round(nextW) === Math.round(w) && Math.round(nextH) === Math.round(h) && nextDpr === dpr && field) return

      w = nextW; h = nextH; dpr = nextDpr
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`

      // Balance the fan within the space left of the workflow panel when that panel is shown.
      cx = w / 2
      const panel = container.parentElement?.querySelector('.project-workflow')
      if (panel && getComputedStyle(panel).display !== 'none') {
        const covered = rect.right - panel.getBoundingClientRect().left
        if (covered > 0 && covered < w * 0.4) cx = (w - covered) / 2 + covered * 0.25
      }
      geo = fanGeometry(w, h, cx)
      sp.x = ptr.x = geo.ox; sp.y = ptr.y = h * 0.5; sp.vx = sp.vy = 0
      field = buildField(w, h, geo)
      if (pal) pal = createPalette(themeRef.current, modeRef.current, dpr, w < 600)
      const n = field.rays.length * 6
      buckets = Array.from({ length: VARIANTS * SEGMENTS }, () =>
        [0, 1].map(() => Array.from({ length: ALPHA_LEVELS }, () => new Float32Array(n))))
      bucketLen = Array.from({ length: VARIANTS * SEGMENTS }, () => [0, 1].map(() => new Int32Array(ALPHA_LEVELS)))
      // Settle the breeze into its steady state, then paint now (resizing clears the canvas).
      if (!reduced) for (let i = 0; i < 120; i++) physicsStep(STEP)
      drawFrame(performance.now(), true)
    }

    function ensurePalette() {
      if (!pal || pal.theme !== themeRef.current || pal.mode !== modeRef.current || pal.dpr !== dpr || pal.small !== w < 600) {
        pal = createPalette(themeRef.current, modeRef.current, dpr, w < 600)
      }
    }

    // Distance from (px,py) to segment (ax,ay)-(bx,by); writes the closest parameter to out[0].
    const closest = [0]
    function segDist(px, py, ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay
      const l2 = dx * dx + dy * dy || 1
      let t = ((px - ax) * dx + (py - ay) * dy) / l2
      t = t < 0 ? 0 : t > 1 ? 1 : t
      closest[0] = t
      const ex = ax + dx * t - px, ey = ay + dy * t - py
      return Math.sqrt(ex * ex + ey * ey)
    }

    // One fixed physics step for every ray (dt in seconds).
    function physicsStep(dt) {
      simTime += dt
      const t = simTime
      const { ox, oy } = geo
      const radius = Math.min(200, Math.max(100, Math.min(w, h) * 0.36))
      const pointerOn = influence > 0.001
      const tapOn = tap.s > 0.001
      const rays = field.rays
      for (let i = 0; i < rays.length; i++) {
        const r = rays[i]
        // Breeze: two waves travelling across the fan plus a slow gust envelope, so adjacent rays
        // sway together while distant ones do their own thing; plus each ray's own sway.
        const a = r.a0
        const breeze =
          (46 * Math.sin(a * 3.1 - t * 0.42) +
            28 * Math.sin(a * 7.7 + t * 0.29 + 1.3) +
            22 * Math.sin(t * 0.13 + 0.7) * Math.sin(a * 1.9 - t * 0.09)) * r.flex
        const own = r.na * r.flex * (Math.sin(t * r.nw1 + r.np1) * 0.65 + Math.sin(t * r.nw2 + r.np2) * 0.35)
        let f1 = (breeze + own) * 0.55
        let f2 = breeze + own

        if (pointerOn || tapOn) {
          // Current node positions (rest line plus perpendicular bend).
          const d1 = r.r0 + 0.5 * (r.cl - r.r0)
          const m1x = ox + r.ux * d1 + r.nx * r.q1, m1y = oy + r.uy * d1 + r.ny * r.q1
          const m2x = ox + r.ux * r.cl + r.nx * r.q2, m2y = oy + r.uy * r.cl + r.ny * r.q2
          const s0x = ox + r.ux * r.r0, s0y = oy + r.uy * r.r0
          if (pointerOn) {
            // Closest point on the branch to the pointer, as a position s along it (0..1).
            let d = segDist(sp.x, sp.y, s0x, s0y, m1x, m1y)
            let s = closest[0] * 0.5
            const dB = segDist(sp.x, sp.y, m1x, m1y, m2x, m2y)
            if (dB < d) { d = dB; s = 0.5 + closest[0] * 0.5 }
            if (d < radius) {
              const fall = (1 - d / radius) ** 2 * influence
              // Which side of the branch the pointer is on: push away from it...
              const px = s < 0.5 ? s0x + (m1x - s0x) * (s * 2) : m1x + (m2x - m1x) * (s * 2 - 1)
              const py = s < 0.5 ? s0y + (m1y - s0y) * (s * 2) : m1y + (m2y - m1y) * (s * 2 - 1)
              const side = (px - sp.x) * r.nx + (py - sp.y) * r.ny
              const away = (side >= 0 ? 1 : -1) * 440
              // ...and drag it along with the pointer's motion, like a hand brushing past.
              const drag = (sp.vx * r.nx + sp.vy * r.ny) * 1.1
              let f = (away + drag) * fall
              f = f > 1100 ? 1100 : f < -1100 ? -1100 : f
              // Spread to the nodes by where the touch is (hat weights): the touched part moves first.
              const wB1 = s < 0.5 ? s * 2 : 2 - s * 2
              const wB2 = s < 0.5 ? 0 : s * 2 - 1
              f1 += f * wB1
              f2 += f * wB2
            }
          }
          if (tapOn) {
            const dx = m2x - tap.x, dy = m2y - tap.y
            const d = Math.sqrt(dx * dx + dy * dy)
            const tr = radius * 1.2
            if (d < tr) {
              const side = dx * r.nx + dy * r.ny
              const f = (side >= 0 ? 1 : -1) * 700 * (1 - d / tr) ** 2 * tap.s
              f1 += f * 0.5
              f2 += f
            }
          }
        }

        // Springs: anchor each node to rest, bending stiffness couples them, light neighbour pull.
        const bendErr = r.q2 - 2 * r.q1
        const nb = r.left >= 0 && r.right >= 0 ? (rays[r.left].q2 + rays[r.right].q2 - 2 * r.q2) * 3 : 0
        const a1 = f1 - r.k1 * r.q1 + 2 * r.kc * bendErr - r.c1 * r.v1
        const a2 = f2 - r.k2 * r.q2 - r.kc * bendErr - r.c2 * r.v2 + nb
        r.v1 += a1 * dt; r.v2 += a2 * dt
        r.q1 += r.v1 * dt; r.q2 += r.v2 * dt
        if (r.q1 > MAX_BEND) { r.q1 = MAX_BEND; r.v1 = 0 } else if (r.q1 < -MAX_BEND) { r.q1 = -MAX_BEND; r.v1 = 0 }
        if (r.q2 > MAX_BEND) { r.q2 = MAX_BEND; r.v2 = 0 } else if (r.q2 < -MAX_BEND) { r.q2 = -MAX_BEND; r.v2 = 0 }
      }
      if (tapOn) tap.s *= Math.exp(-dt / 0.18)
    }

    function update(t, dtMs) {
      const dt = dtMs / 1000
      // Pointer: light smoothing only (the springs supply the inertia); velocity from the smoothed path.
      const k = 1 - Math.exp(-dtMs / 45)
      const nx = sp.x + (ptr.x - sp.x) * k
      const ny = sp.y + (ptr.y - sp.y) * k
      const ivx = dt > 0 ? (nx - sp.x) / dt : 0
      const ivy = dt > 0 ? (ny - sp.y) / dt : 0
      const kv = 1 - Math.exp(-dtMs / 60)
      sp.vx += (Math.max(-1600, Math.min(1600, ivx)) - sp.vx) * kv
      sp.vy += (Math.max(-1600, Math.min(1600, ivy)) - sp.vy) * kv
      sp.x = nx; sp.y = ny
      const targetInfluence = interactive && ptr.inside && !reduced ? 1 : 0
      influence += (targetInfluence - influence) * (1 - Math.exp(-dtMs / (targetInfluence ? 260 : 700)))
      if (Math.abs(targetInfluence - influence) < 0.001) influence = targetInfluence

      // Fixed-step springs: stable at any frame rate.
      if (!reduced) {
        acc += Math.min(dt, 0.1)
        while (acc >= STEP) { physicsStep(STEP); acc -= STEP }
      }

      const { ox, oy } = geo
      const relX = (sp.x - ox) * influence
      const relY = (sp.y - oy * 0.62) * influence

      // Layer 1: the glow leans a little towards the pointer, slowly.
      const kg = 1 - Math.exp(-dtMs / 700)
      glow.x += (relX * 0.04 - glow.x) * kg
      glow.y += (relY * 0.03 - glow.y) * kg

      // Layer 2 geometry: each ray as a quadratic Bézier through origin, middle node and tip.
      const rays = field.rays
      for (let i = 0; i < rays.length; i++) {
        const r = rays[i]
        r.cl = r.len * (1 + (reduced ? 0 : Math.sin(t * r.lw + r.lp) * r.la))
        const d1 = r.r0 + 0.5 * (r.cl - r.r0)
        const m1x = ox + r.ux * d1 + r.nx * r.q1, m1y = oy + r.uy * d1 + r.ny * r.q1
        r.sx = ox + r.ux * r.r0; r.sy = oy + r.uy * r.r0
        r.ex = ox + r.ux * r.cl + r.nx * r.q2; r.ey = oy + r.uy * r.cl + r.ny * r.q2
        // Control point so the curve passes through the middle node at t = 0.5.
        r.qx = 2 * m1x - (r.sx + r.ex) / 2
        r.qy = 2 * m1y - (r.sy + r.ey) / 2
      }

      // Layer 3: points sit on the curve at their (gently sliding) parameter.
      const pts = field.points
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        const r = rays[p.ray]
        let s = p.s0 + (reduced ? 0 : Math.sin(t * p.sw + p.sp) * p.sa)
        s = s > 1 ? 1 : s
        const u = 1 - s
        p.x = u * u * r.sx + 2 * u * s * r.qx + s * s * r.ex
        p.y = u * u * r.sy + 2 * u * s * r.qy + s * s * r.ey
      }

      // Layer 4: foreground particles drift more and lean with stronger parallax.
      const radius = Math.min(200, Math.max(100, Math.min(w, h) * 0.36))
      const kf = 1 - Math.exp(-dtMs / 220)
      const fg = field.fg
      for (let i = 0; i < fg.length; i++) {
        const f = fg[i]
        const bx = f.bx + (reduced ? 0 : Math.sin(t * f.wx + f.ph) * f.ax)
        const by = f.by + (reduced ? 0 : Math.cos(t * f.wy + f.ph * 1.7) * f.ay)
        let tx = relX * -0.03 * f.depth, ty = relY * -0.025 * f.depth
        if (influence > 0) {
          const dx = bx - sp.x, dy = by - sp.y
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d < radius * 1.1 && d > 0.001) {
            const kk = (1 - d / (radius * 1.1)) ** 2 * 30 * influence * f.depth
            tx += (dx / d) * kk; ty += (dy / d) * kk
          }
        }
        f.ox += (tx - f.ox) * kf; f.oy += (ty - f.oy) * kf
        f.x = bx + f.ox; f.y = by + f.oy
      }
    }

    function render(t) {
      ensurePalette()
      const { ox, oy, rx, ry } = geo
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      // Layer 1: atmosphere. Each glow breathes on its own slow period.
      const breathe = reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 0.00021)
      const breatheCore = reduced ? 1 : 0.86 + 0.14 * Math.sin(t * 0.00033 + 1.2)
      ctx.globalCompositeOperation = pal.dark ? 'lighter' : 'source-over'
      ctx.globalAlpha = pal.atmosphereAlpha * breathe
      ctx.drawImage(pal.atmosphere, ox - rx * 1.45 + glow.x * 0.6, oy - ry * 1.45 + glow.y * 0.6, rx * 2.9, ry * 2.5)
      ctx.globalAlpha = pal.midAlpha * breatheCore
      ctx.drawImage(pal.midGlow, ox - rx * 0.95 + glow.x, oy - ry * 0.95 + glow.y, rx * 1.9, ry * 1.9)
      ctx.globalAlpha = pal.coreAlpha * breatheCore
      ctx.drawImage(pal.coreGlow, ox - rx * 0.5 + glow.x * 1.4, oy - ry * 0.7 + glow.y * 1.4, rx * 1.0, ry * 1.2)
      ctx.globalCompositeOperation = 'source-over'

      // Layer 2: each curve split into SEGMENTS quadratic pieces (de Casteljau sub-curves), bucketed
      // so colour runs inner → outer along the ray. The innermost piece is fainter, so hundreds of
      // rays converging on the origin do not pile up into a haze.
      const rays = field.rays
      for (let c = 0; c < bucketLen.length; c++) { bucketLen[c][0].fill(0); bucketLen[c][1].fill(0) }
      for (let i = 0; i < rays.length; i++) {
        const r = rays[i]
        // B'(t) = 2(1-t)(Q-S) + 2t(E-Q)
        const ax = r.qx - r.sx, ay = r.qy - r.sy
        const bx = r.ex - r.qx, by = r.ey - r.qy
        let t0 = 0
        let x0 = r.sx, y0 = r.sy
        for (let k = 0; k < SEGMENTS; k++) {
          const t1 = (k + 1) / SEGMENTS
          const u1 = 1 - t1
          const x1 = u1 * u1 * r.sx + 2 * u1 * t1 * r.qx + t1 * t1 * r.ex
          const y1 = u1 * u1 * r.sy + 2 * u1 * t1 * r.qy + t1 * t1 * r.ey
          // Sub-curve control point: P(t0) + (t1 - t0)/2 · B'(t0).
          const h0 = (t1 - t0) * (1 - t0), h1 = (t1 - t0) * t0
          const qx = x0 + h0 * ax + h1 * bx
          const qy = y0 + h0 * ay + h1 * by
          const segA = k === 0 ? 0.62 : k === 3 ? 0.8 : 1
          const lvl = Math.min(ALPHA_LEVELS - 1, Math.floor(r.alpha * segA * ALPHA_LEVELS))
          const ci = r.variant * SEGMENTS + k
          const arr = buckets[ci][r.wide][lvl]
          let n = bucketLen[ci][r.wide][lvl]
          arr[n++] = x0; arr[n++] = y0; arr[n++] = qx; arr[n++] = qy; arr[n++] = x1; arr[n++] = y1
          bucketLen[ci][r.wide][lvl] = n
          x0 = x1; y0 = y1; t0 = t1
        }
      }
      ctx.lineCap = 'round'
      for (let c = 0; c < buckets.length; c++) {
        ctx.strokeStyle = pal.segStroke[c]
        for (let wi = 0; wi < 2; wi++) {
          ctx.lineWidth = wi ? 0.8 : 0.42
          for (let l = 0; l < ALPHA_LEVELS; l++) {
            const n = bucketLen[c][wi][l]
            if (!n) continue
            const arr = buckets[c][wi][l]
            ctx.globalAlpha = pal.lineAlpha * ((l + 0.5) / ALPHA_LEVELS)
            ctx.beginPath()
            for (let k = 0; k < n; k += 6) { ctx.moveTo(arr[k], arr[k + 1]); ctx.quadraticCurveTo(arr[k + 2], arr[k + 3], arr[k + 4], arr[k + 5]) }
            ctx.stroke()
          }
        }
      }

      // Layer 3: soft halos for the larger points (sprites), then crisp cores on top.
      const pts = field.points
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalAlpha = 0.85
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        if (!p.halo) continue
        ctx.drawImage(pal.haloSprites[p.c], p.x * dpr - pal.haloR, p.y * dpr - pal.haloR)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      for (let c = 0; c < pal.dotFill.length; c++) {
        ctx.fillStyle = pal.dotFill[c]
        for (let band = 0; band < 3; band++) {
          ctx.globalAlpha = 0.62 + band * 0.19
          ctx.beginPath()
          let any = false
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i]
            if (p.c !== c || p.band !== band) continue
            const rr = p.r * (reduced ? 1 : 0.84 + 0.16 * Math.sin(t * p.pw + p.pp))
            ctx.moveTo(p.x + rr, p.y)
            ctx.arc(p.x, p.y, rr, 0, TAU)
            any = true
          }
          if (any) ctx.fill()
        }
      }

      // Layer 4: foreground glows (pre-rendered sprites) and bright cores.
      const fg = field.fg
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      for (let i = 0; i < fg.length; i++) {
        const f = fg[i]
        ctx.globalAlpha = reduced ? 0.85 : 0.7 + 0.3 * Math.sin(t * f.pw + f.pp)
        ctx.drawImage(pal.fgSprites[f.c], f.x * dpr - pal.spriteR, f.y * dpr - pal.spriteR)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalAlpha = 0.95
      for (let c = 0; c < pal.dotFill.length; c++) {
        ctx.fillStyle = pal.dotFill[c]
        ctx.beginPath()
        let any = false
        for (let i = 0; i < fg.length; i++) {
          const f = fg[i]
          if (f.c !== c) continue
          ctx.moveTo(f.x + f.r, f.y)
          ctx.arc(f.x, f.y, f.r, 0, TAU)
          any = true
        }
        if (any) ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    function drawFrame(t, once = false) {
      if (!once) {
        rafId = 0
        if (!documentVisible || !inView || reduced) return
        rafId = requestAnimationFrame(drawFrame)
        // Touch / coarse pointers: ~30fps keeps the ambient motion smooth but battery-friendly.
        if (!interactive && lastTime && t - lastTime < COARSE_FRAME * 0.9) return
      }
      const dt = lastTime ? Math.min(t - lastTime, 100) : 16.7
      lastTime = t
      if (!field) return
      update(t, once ? 0 : dt)
      render(t)
    }

    function start() {
      if (!rafId && documentVisible && inView && !reduced) {
        lastTime = 0
        rafId = requestAnimationFrame(drawFrame)
      }
    }

    function stop() {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = 0
    }

    // Theme / mode changes: the running loop picks them up itself; a static frame needs a redraw.
    redrawRef.current = () => {
      if (field && !rafId) drawFrame(performance.now(), true)
    }

    function onMove(e) {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      const r = canvas.getBoundingClientRect()
      ptr.x = e.clientX - r.left
      ptr.y = e.clientY - r.top
      if (!ptr.inside) {
        // Start the smoothed pointer where the cursor enters, so nothing jumps.
        ptr.inside = true
        if (influence < 0.05) { sp.x = ptr.x; sp.y = ptr.y; sp.vx = sp.vy = 0 }
      }
    }

    function onLeave() { ptr.inside = false }

    // Touch: a gentle ripple from the tap point. pointerdown only, so scrolling is never captured.
    function onDown(e) {
      if (e.pointerType !== 'touch' || reduced) return
      const r = canvas.getBoundingClientRect()
      tap.x = e.clientX - r.left
      tap.y = e.clientY - r.top
      tap.s = 1
    }

    function onVis() {
      documentVisible = !document.hidden
      if (documentVisible) start()
      else stop()
    }

    function onMotionPreference(event) {
      reduced = event.matches
      if (reduced) {
        stop()
        ptr.inside = false
        influence = 0
        tap.s = 0
        glow.x = glow.y = 0
        for (const r of field?.rays || []) { r.q1 = r.q2 = r.v1 = r.v2 = 0 }
        for (const f of field?.fg || []) { f.ox = 0; f.oy = 0 }
        drawFrame(performance.now(), true)
      } else {
        start()
      }
    }

    function onPointerType(event) {
      interactive = event.matches
      if (!interactive) ptr.inside = false
    }

    let resizeRaf = 0
    const ro = new ResizeObserver(() => {
      if (resizeRaf) return
      resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; setup() })
    })
    const io = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting)
      if (inView) start()
      else stop()
    }, { rootMargin: '120px 0px' })

    setup() // also draws the first (and, for reduced motion, only) frame
    ro.observe(container)
    io.observe(container)

    canvas.addEventListener('pointermove', onMove, { passive: true })
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('pointerdown', onDown, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    motionQuery.addEventListener('change', onMotionPreference)
    finePointerQuery.addEventListener('change', onPointerType)

    return () => {
      ro.disconnect()
      io.disconnect()
      if (resizeRaf) cancelAnimationFrame(resizeRaf)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointerdown', onDown)
      document.removeEventListener('visibilitychange', onVis)
      motionQuery.removeEventListener('change', onMotionPreference)
      finePointerQuery.removeEventListener('change', onPointerType)
      redrawRef.current = null
      stop()
    }
  }, [])

  return (
    <div className="stripe-viz" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  )
}

export default InteractiveStripeVisualization
