import { useEffect, useRef } from 'react'
import { VIZ_THEMES } from './vizThemes'

/*
 * Featured Projects visual: a radial field of fine light rays fanning out from a glowing origin at
 * the lower middle of the frame, drawn as four independent layers:
 *   1. atmosphere  – warm radial glows (pre-rendered sprites) that breathe and lean towards the cursor
 *   2. rays        – hundreds of thin lines, each swaying on its own two-frequency angle and length cycle
 *   3. ray points  – small particles riding the rays, sliding along them and pulsing in size
 *   4. foreground  – a few brighter glowing particles with wider drift and stronger parallax
 *
 * Interaction (fine pointers only): the pointer is smoothed twice (an inertia-like lag), and each
 * ray's bend and each foreground particle's offset ease towards their targets, so motion starts,
 * stops and settles smoothly. Influence falls off with distance; layers respond at different
 * strengths. Touch devices get the autonomous motion only.
 *
 * Performance: one canvas, density capped at 1.5, delta-time motion, ray segments batched into
 * a few dozen strokes per frame (colour x width x alpha buckets with static membership, so nothing
 * flickers between buckets), points batched per colour, glows are pre-rendered sprites (no
 * shadowBlur). Coarse pointers run at ~30fps; nothing runs off screen or in a hidden tab; reduced
 * motion gets a single static frame. Interaction is O(rays + points) per frame (a few thousand
 * distance checks), cheap enough that a spatial grid would cost more than it saves.
 */

const DENSITY_CAP = 1.5
const TAU = Math.PI * 2
const COARSE_FRAME = 1000 / 30
const ALPHA_LEVELS = 6
const SEGMENTS = 4
const VARIANTS = 2 // per-ray colour variation: index 0 leans violet, 1 leans blue
const SEED = 20251215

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
    rays.push({
      a0: ang,
      len,
      r0: len * rand() * 0.05,
      // Two sway frequencies per ray: periods ~14–40 s, so no two rays move in step.
      aa1: 0.004 + rand() * 0.009, aw1: 0.00016 + rand() * 0.0003, ap1: rand() * TAU,
      aa2: 0.002 + rand() * 0.004, aw2: 0.00041 + rand() * 0.0005, ap2: rand() * TAU,
      la: 0.012 + rand() * 0.026, lw: 0.0002 + rand() * 0.00035, lp: rand() * TAU,
      alpha: prominent ? 0.58 + rand() * 0.3 : 0.14 + rand() * 0.34,
      wide: prominent ? 1 : 0,
      variant: rand() < 0.5 ? 0 : 1,
      depth: 0.6 + rand() * 0.7,
      // Eased bend (applied with more weight towards the tip) and its per-frame geometry.
      dx: 0, dy: 0, ux: 0, uy: 0, cl: 0,
    })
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
      points.push({
        ray: i,
        s0,
        sa: 0.008 + rand() * 0.02, sw: 0.0002 + rand() * 0.0004, sp: rand() * TAU,
        r: (s0 > 0.95 ? 0.9 : 0.6) + rand() * (ray.wide ? 1.5 : 1.1),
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
      r: (1.6 + rand() * 1.5) * fgScale,
      c: [0, 1, 2, 3, 4, 5][Math.floor(rand() * 6)],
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
  // On the dark field, lift colours towards white so hairlines stay visible.
  const lift = (c) => (dark ? mix(c, [255, 255, 255], 0.28) : c)
  const variantTarget = [mid, outer]

  // Segment colours run inner → mid → outer along each ray, with a slight per-variant lean.
  const segStroke = []
  for (let v = 0; v < VARIANTS; v++) {
    for (let k = 0; k < SEGMENTS; k++) {
      // Pink core, violet middle, blue tips: [inner, inner→mid, mid→outer, outer].
      const stops = [inner, mix(inner, mid, 0.6), mix(mid, outer, 0.45), outer]
      const c = mix(stops[k], variantTarget[v], 0.1)
      segStroke.push(`rgb(${rgbStr(lift(c))})`)
    }
  }

  const dotColors = theme.palette.map((c) => lift(c))
  const [warm, warmOuter, core] = theme.halos
  const spriteR = (small ? 8 : 12) * dpr
  return {
    theme, mode, dpr, dark, small,
    segStroke,
    dotFill: dotColors.map((c) => `rgb(${rgbStr(c)})`),
    lineAlpha: dark ? 0.78 : 0.9,
    atmosphere: radialSprite([[0, warm, 1], [0.4, warm, 0.88], [0.7, warmOuter, 0.42], [1, warmOuter, 0]]),
    midGlow: radialSprite([[0, mid, 0.8], [0.5, mid, 0.22], [1, mid, 0]]),
    coreGlow: radialSprite([[0, core, 1], [0.38, core, 0.5], [1, core, 0]]),
    atmosphereAlpha: dark ? 0.24 : 0.92,
    midAlpha: dark ? 0.16 : 0.12,
    coreAlpha: dark ? 0.5 : 0.78,
    fgSprites: dotColors.map((c) => radialSprite([[0, c, dark ? 0.5 : 0.42], [0.45, c, 0.14], [1, c, 0]], Math.ceil(spriteR * 2))),
    spriteR,
  }
}

function InteractiveStripeVisualization({ themeKey = 'stripe', mode = 'light' }) {
  const canvasRef = useRef(null)
  const themeRef = useRef(VIZ_THEMES[themeKey] || VIZ_THEMES.stripe)
  const modeRef = useRef(mode)
  const redrawRef = useRef(null)

  useEffect(() => {
    themeRef.current = VIZ_THEMES[themeKey] || VIZ_THEMES.stripe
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
    let documentVisible = !document.hidden
    let inView = false
    let reduced = motionQuery.matches
    let interactive = finePointerQuery.matches
    // Pointer target, then two smoothing stages (sp follows ptr, sp2 follows sp) for inertia.
    const ptr = { x: 0, y: 0, inside: false }
    const sp = { x: 0, y: 0 }
    const sp2 = { x: 0, y: 0 }
    let influence = 0
    // Atmosphere lean, eased separately so the glow drifts slowly behind the pointer.
    const glow = { x: 0, y: 0 }
    // Reused per-frame stroke buckets: [colour][width][alphaLevel] → flat coordinate list.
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
      sp.x = sp2.x = ptr.x = geo.ox; sp.y = sp2.y = ptr.y = h * 0.5
      field = buildField(w, h, geo)
      if (pal) pal = createPalette(themeRef.current, modeRef.current, dpr, w < 600)
      const n = field.rays.length * 4
      buckets = Array.from({ length: VARIANTS * SEGMENTS }, () =>
        [0, 1].map(() => Array.from({ length: ALPHA_LEVELS }, () => new Float32Array(n))))
      bucketLen = Array.from({ length: VARIANTS * SEGMENTS }, () => [0, 1].map(() => new Int32Array(ALPHA_LEVELS)))
      // Resizing the canvas clears it: repaint now rather than waiting for the loop.
      drawFrame(performance.now(), true)
    }

    function ensurePalette() {
      if (!pal || pal.theme !== themeRef.current || pal.mode !== modeRef.current || pal.dpr !== dpr || pal.small !== w < 600) {
        pal = createPalette(themeRef.current, modeRef.current, dpr, w < 600)
      }
    }

    function update(t, dt) {
      // Pointer: two exponential stages give a soft start and a gentle glide to a stop.
      const k1 = 1 - Math.exp(-dt / 110)
      const k2 = 1 - Math.exp(-dt / 170)
      sp.x += (ptr.x - sp.x) * k1; sp.y += (ptr.y - sp.y) * k1
      sp2.x += (sp.x - sp2.x) * k2; sp2.y += (sp.y - sp2.y) * k2
      const targetInfluence = interactive && ptr.inside && !reduced ? 1 : 0
      influence += (targetInfluence - influence) * (1 - Math.exp(-dt / (targetInfluence ? 380 : 900)))
      if (Math.abs(targetInfluence - influence) < 0.001) influence = targetInfluence

      const { ox, oy } = geo
      const radius = Math.min(220, Math.max(110, Math.min(w, h) * 0.42))
      const relX = (sp2.x - ox) * influence
      const relY = (sp2.y - oy * 0.62) * influence

      // Layer 1: the glow leans a little towards the pointer, slowly.
      const kg = 1 - Math.exp(-dt / 600)
      glow.x += (relX * 0.05 - glow.x) * kg
      glow.y += (relY * 0.04 - glow.y) * kg

      // Layer 2: rays sway on their own cycles; near the pointer they bend away from it.
      const kr = 1 - Math.exp(-dt / 260)
      const rays = field.rays
      for (let i = 0; i < rays.length; i++) {
        const r = rays[i]
        const ang = r.a0 + (reduced ? 0 : Math.sin(t * r.aw1 + r.ap1) * r.aa1 + Math.sin(t * r.aw2 + r.ap2) * r.aa2)
        r.ux = Math.cos(ang); r.uy = Math.sin(ang)
        r.cl = r.len * (1 + (reduced ? 0 : Math.sin(t * r.lw + r.lp) * r.la))
        let tx = relX * 0.012 * r.depth, ty = relY * 0.01 * r.depth
        if (influence > 0) {
          const d0 = r.r0 + 0.72 * (r.cl - r.r0)
          const qx = ox + r.ux * d0 - sp2.x, qy = oy + r.uy * d0 - sp2.y
          const d = Math.hypot(qx, qy)
          if (d < radius && d > 0.001) {
            const f = (1 - d / radius) ** 2 * 26 * influence * r.depth
            tx += (qx / d) * f; ty += (qy / d) * f
          }
        }
        r.dx += (tx - r.dx) * kr; r.dy += (ty - r.dy) * kr
      }

      // Layer 3: points ride their ray (inheriting its bend, a little amplified) and slide along it.
      const pts = field.points
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        const r = rays[p.ray]
        const s = Math.min(1, p.s0 + (reduced ? 0 : Math.sin(t * p.sw + p.sp) * p.sa))
        const d = r.r0 + s * (r.cl - r.r0)
        const bend = Math.pow(s, 1.4) * 1.2
        p.x = ox + r.ux * d + r.dx * bend
        p.y = oy + r.uy * d + r.dy * bend
      }

      // Layer 4: foreground particles drift more and react more strongly.
      const kf = 1 - Math.exp(-dt / 200)
      const fg = field.fg
      for (let i = 0; i < fg.length; i++) {
        const f = fg[i]
        const bx = f.bx + (reduced ? 0 : Math.sin(t * f.wx + f.ph) * f.ax)
        const by = f.by + (reduced ? 0 : Math.cos(t * f.wy + f.ph * 1.7) * f.ay)
        let tx = relX * -0.03 * f.depth, ty = relY * -0.025 * f.depth
        if (influence > 0) {
          const dx = bx - sp2.x, dy = by - sp2.y
          const d = Math.hypot(dx, dy)
          if (d < radius * 1.1 && d > 0.001) {
            const k = (1 - d / (radius * 1.1)) ** 2 * 34 * influence * f.depth
            tx += (dx / d) * k; ty += (dy / d) * k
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
      ctx.drawImage(pal.coreGlow, ox - rx * 0.62 + glow.x * 1.4, oy - ry * 0.85 + glow.y * 1.4, rx * 1.24, ry * 1.5)
      ctx.globalCompositeOperation = 'source-over'

      // Layer 2: rays as SEGMENTS pieces each, bucketed so colour runs inner → outer along the ray.
      const rays = field.rays
      for (let c = 0; c < bucketLen.length; c++) { bucketLen[c][0].fill(0); bucketLen[c][1].fill(0) }
      const segAlpha = [0.95, 1, 0.9, 0.72]
      for (let i = 0; i < rays.length; i++) {
        const r = rays[i]
        let px = ox + r.ux * r.r0, py = oy + r.uy * r.r0
        for (let k = 0; k < SEGMENTS; k++) {
          const s = (k + 1) / SEGMENTS
          const d = r.r0 + s * (r.cl - r.r0)
          const bend = Math.pow(s, 1.5)
          const nx = ox + r.ux * d + r.dx * bend
          const ny = oy + r.uy * d + r.dy * bend
          const lvl = Math.min(ALPHA_LEVELS - 1, Math.floor(r.alpha * segAlpha[k] * ALPHA_LEVELS))
          const ci = r.variant * SEGMENTS + k
          const arr = buckets[ci][r.wide][lvl]
          let n = bucketLen[ci][r.wide][lvl]
          arr[n++] = px; arr[n++] = py; arr[n++] = nx; arr[n++] = ny
          bucketLen[ci][r.wide][lvl] = n
          px = nx; py = ny
        }
      }
      ctx.lineCap = 'round'
      for (let c = 0; c < buckets.length; c++) {
        ctx.strokeStyle = pal.segStroke[c]
        for (let wi = 0; wi < 2; wi++) {
          ctx.lineWidth = wi ? 0.95 : 0.55
          for (let l = 0; l < ALPHA_LEVELS; l++) {
            const n = bucketLen[c][wi][l]
            if (!n) continue
            const arr = buckets[c][wi][l]
            ctx.globalAlpha = pal.lineAlpha * ((l + 0.5) / ALPHA_LEVELS)
            ctx.beginPath()
            for (let k = 0; k < n; k += 4) { ctx.moveTo(arr[k], arr[k + 1]); ctx.lineTo(arr[k + 2], arr[k + 3]) }
            ctx.stroke()
          }
        }
      }

      // Layer 3: points, one path per colour and brightness band; size pulses smoothly.
      const pts = field.points
      for (let c = 0; c < pal.dotFill.length; c++) {
        ctx.fillStyle = pal.dotFill[c]
        for (let band = 0; band < 3; band++) {
          ctx.globalAlpha = 0.5 + band * 0.22
          ctx.beginPath()
          let any = false
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i]
            if (p.c !== c || p.band !== band) continue
            const rr = p.r * (reduced ? 1 : 0.82 + 0.18 * Math.sin(t * p.pw + p.pp))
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
      ctx.globalAlpha = 0.92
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
      update(t, once ? 1000 : dt)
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
      const r = canvas.getBoundingClientRect()
      ptr.x = e.clientX - r.left
      ptr.y = e.clientY - r.top
      if (!ptr.inside) {
        // Start the smoothed pointer where the cursor enters, so nothing jumps.
        ptr.inside = true
        if (influence < 0.05) { sp.x = sp2.x = ptr.x; sp.y = sp2.y = ptr.y }
      }
    }

    function onLeave() { ptr.inside = false }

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
        glow.x = glow.y = 0
        for (const r of field?.rays || []) { r.dx = 0; r.dy = 0 }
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
    document.addEventListener('visibilitychange', onVis)
    motionQuery.addEventListener('change', onMotionPreference)
    finePointerQuery.addEventListener('change', onPointerType)

    return () => {
      ro.disconnect()
      io.disconnect()
      if (resizeRaf) cancelAnimationFrame(resizeRaf)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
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
