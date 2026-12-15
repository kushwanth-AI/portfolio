import { useEffect, useRef } from 'react'
import { VIZ_THEMES } from './vizThemes'

/*
 * Featured Projects visual: a radial AI-network on a deep graphite field (warm cream in light mode).
 * Particles sit on a seeded radial layout around a central hub, linked to their nearest
 * neighbours and towards the hub. The cursor gently pushes nearby particles aside; everything
 * eases back when it leaves. Colours come from the selected visualization theme's swatches.
 *
 * Performance: one canvas, density capped at 1.5, lines batched into a handful of strokes per
 * frame (colour x alpha buckets), particles batched per colour, glows are pre-rendered sprites.
 * 60fps only while the pointer is interacting or particles are settling, 30fps ambient drift
 * otherwise, nothing while off screen / tab hidden, a single static frame for reduced motion.
 */

const DENSITY_CAP = 1.5
const TAU = Math.PI * 2
const ACTIVE_FRAME = 1000 / 60
const IDLE_FRAME = 1000 / 30
const ALPHA_LEVELS = 8
const SEED = 20240611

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

function interactionRadius(w, h) {
  return Math.min(170, Math.max(90, Math.min(w, h) * 0.32))
}

function buildNetwork(w, h, cx, cy) {
  const rand = mulberry32(SEED)
  // Elliptical field with whitespace around it: wide containers get a wide burst.
  const ry = h * 0.43
  const rx = Math.min(w * 0.4, ry * 2.4)
  const count = Math.round(Math.min(300, Math.max(70, (w * h) / 1900)))
  const arms = 11
  const armOffset = rand() * TAU
  const pts = []

  // Central hub and a small inner ring.
  pts.push({ x: cx, y: cy, ang: 0, rn: 0, r: 3.2, a: 1, c: 0, depth: 1.1, hub: true })
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * TAU + rand() * 0.4
    const rn = 0.06 + rand() * 0.05
    pts.push({ x: cx + Math.cos(ang) * rx * rn, y: cy + Math.sin(ang) * ry * rn, ang, rn, r: 1.3 + rand() * 1.1, a: 0.95, c: 0, depth: 1, hub: true })
  }

  for (let i = 0; i < count; i++) {
    // 70% of particles sit on loose radial arms (the filaments), the rest fill in between.
    let ang
    if (rand() < 0.7) {
      const arm = Math.floor(rand() * arms)
      ang = armOffset + (arm / arms) * TAU + (rand() + rand() + rand() - 1.5) * 0.2
    } else {
      ang = rand() * TAU
    }
    // Denser towards the hub, so the network reads as emerging from the centre.
    const rn = 0.1 + 0.9 * Math.pow(rand(), 1.15)
    // Colour by distance with some mixing: inner → first swatch, outer → last (blue → purple → pink).
    const ct = rn + (rand() - 0.5) * 0.4
    pts.push({
      x: cx + Math.cos(ang) * rx * rn,
      y: cy + Math.sin(ang) * ry * rn,
      ang, rn,
      r: (rn < 0.5 ? 1.1 : 0.7) + rand() * (rn < 0.5 ? 1.5 : 1.1),
      a: 0.95 - rn * 0.55,
      c: ct < 0.38 ? 0 : ct < 0.68 ? 1 : 2,
      depth: 0.45 + rand() * 0.8,
      hub: false,
    })
  }

  // Idle drift parameters: outer particles drift a little more.
  for (const p of pts) {
    p.ax = (p.hub ? 0.6 : 1.2 + p.rn * 2.6) * (0.6 + rand() * 0.8)
    p.ay = p.ax * (0.6 + rand() * 0.6)
    p.wx = 0.00035 + rand() * 0.0005
    p.wy = 0.00035 + rand() * 0.0005
    p.ph = rand() * TAU
    p.glow = !p.hub && rand() < 0.08
    p.ox = 0; p.oy = 0 // eased interaction offset
    p.px = p.x; p.py = p.y // drawn position this frame
  }

  // Links: a filament to the nearest particle further in along the same direction, two short
  // neighbour links for the mesh, and links from the hub to the inner particles.
  const n = pts.length
  const reach = Math.max(40, Math.min(w, h) * 0.14)
  const reach2 = reach * reach
  const seen = new Set()
  const links = []
  const addLink = (i, j) => {
    const key = i < j ? i * 4096 + j : j * 4096 + i
    if (seen.has(key)) return
    seen.add(key)
    links.push(i, j)
  }
  for (let i = 1; i < n; i++) {
    const a = pts[i]
    const near = []
    let inward = -1, inwardD = Infinity
    for (let j = 0; j < n; j++) {
      if (i === j) continue
      const b = pts[j]
      const dx = a.x - b.x, dy = a.y - b.y
      const d2 = dx * dx + dy * dy
      if (d2 < reach2) near.push([d2, j])
      if (b.rn < a.rn - 0.03) {
        let dA = Math.abs(a.ang - b.ang) % TAU
        if (dA > Math.PI) dA = TAU - dA
        if ((dA < 0.3 || j === 0) && d2 < inwardD) { inwardD = d2; inward = j }
      }
    }
    near.sort((p, q) => p[0] - q[0])
    for (let k = 0; k < Math.min(2, near.length); k++) addLink(i, near[k][1])
    if (inward >= 0) addLink(i, inward)
    if (a.rn < 0.26) addLink(0, i)
  }
  return { pts, links: Int16Array.from(links) }
}

function createGlowSprite(rgb, radius, alpha) {
  const size = Math.ceil(radius * 2)
  const c = document.createElement('canvas')
  c.width = size; c.height = size
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(radius, radius, 0, radius, radius, radius)
  grad.addColorStop(0, `rgba(${rgb},${alpha})`)
  grad.addColorStop(0.45, `rgba(${rgb},${alpha * 0.35})`)
  grad.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  return c
}

// Everything that depends on the viz theme or the site's light/dark mode, built once per change.
function createPalette(ctx, theme, mode, dpr, cx, cy, w, h) {
  const dark = mode === 'dark'
  const colors = theme.swatches.map((s) => {
    const [r, g, b] = hexToRgb(s)
    // On cream, deepen pale colours slightly so thin lines keep enough contrast.
    const k = dark ? 1 : 0.86
    return `${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)}`
  })
  const [hr, hg, hb] = hexToRgb(theme.swatches[0])
  const hubR = Math.min(w, h) * 0.34
  const hubGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, hubR)
  hubGlow.addColorStop(0, `rgba(${hr},${hg},${hb},${dark ? 0.24 : 0.16})`)
  hubGlow.addColorStop(0.35, `rgba(${hr},${hg},${hb},${dark ? 0.08 : 0.06})`)
  hubGlow.addColorStop(1, `rgba(${hr},${hg},${hb},0)`)
  const spriteR = 14 * dpr
  return {
    theme, mode, dpr, colors,
    stroke: colors.map((c) => `rgb(${c})`),
    hubGlow, hubR,
    sprites: colors.map((c) => createGlowSprite(c, spriteR, dark ? 0.42 : 0.38)),
    spriteR,
    lineAlpha: dark ? 0.34 : 0.26,
    coreColor: dark ? 'rgba(236,240,255,0.95)' : 'rgba(255,255,255,0.95)',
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
    let w = 0, h = 0, dpr = 1, cx = 0, cy = 0
    let net = null
    let pal = null
    let rafId = 0
    let lastTime = 0
    let lastDraw = 0
    let documentVisible = !document.hidden
    let inView = false
    let reduced = motionQuery.matches
    let interactive = finePointerQuery.matches
    let settling = false
    // Pointer target, smoothed pointer, and influence (fades in on enter, out on leave).
    const ptr = { x: 0, y: 0, inside: false }
    const sp = { x: 0, y: 0 }
    let influence = 0
    // Reused per-frame line buckets: [colour][alphaLevel] → flat coordinate list.
    let buckets = []
    let bucketLen = []

    function setup() {
      const rect = container.getBoundingClientRect()
      const nextDpr = Math.min(window.devicePixelRatio || 1, DENSITY_CAP)
      const nextW = Math.max(rect.width, 240)
      const nextH = Math.max(rect.height, 180)
      // ResizeObserver also fires on observe() and for sub-pixel jitter: only rebuild on a real change.
      if (Math.round(nextW) === Math.round(w) && Math.round(nextH) === Math.round(h) && nextDpr === dpr && net) return

      w = nextW; h = nextH; dpr = nextDpr
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`

      // Balance the burst within the space left of the workflow panel when that panel is shown.
      cx = w / 2
      const panel = container.parentElement?.querySelector('.project-workflow')
      if (panel && getComputedStyle(panel).display !== 'none') {
        const covered = rect.right - panel.getBoundingClientRect().left
        if (covered > 0 && covered < w * 0.4) cx = (w - covered) / 2 + covered * 0.25
      }
      cy = h / 2
      sp.x = ptr.x = cx; sp.y = ptr.y = cy
      net = buildNetwork(w, h, cx, cy)
      pal = null
      const segs = net.links.length / 2
      buckets = [0, 1, 2].map(() => Array.from({ length: ALPHA_LEVELS }, () => new Float32Array(segs * 4)))
      bucketLen = [0, 1, 2].map(() => new Int32Array(ALPHA_LEVELS))
      // Resizing the canvas clears it: repaint now rather than waiting for the (throttled) loop.
      drawFrame(performance.now(), true)
    }

    function ensurePalette() {
      if (!pal || pal.theme !== themeRef.current || pal.mode !== modeRef.current || pal.dpr !== dpr) {
        pal = createPalette(ctx, themeRef.current, modeRef.current, dpr, cx, cy, w, h)
      }
    }

    // Moves particles; returns true while anything is still visibly easing.
    function update(t, dt) {
      const k = 1 - Math.exp(-dt / 90) // pointer smoothing
      sp.x += (ptr.x - sp.x) * k
      sp.y += (ptr.y - sp.y) * k
      const targetInfluence = interactive && ptr.inside && !reduced ? 1 : 0
      influence += (targetInfluence - influence) * (1 - Math.exp(-dt / (targetInfluence ? 220 : 420)))
      if (Math.abs(targetInfluence - influence) < 0.002) influence = targetInfluence

      const radius = interactionRadius(w, h)
      const push = 20
      const ease = 1 - Math.exp(-dt / 140)
      // Gentle parallax: the network leans a few px away from the cursor.
      const parX = (sp.x - cx) * -0.014 * influence
      const parY = (sp.y - cy) * -0.014 * influence
      let moving = influence > 0 && influence < 1
      const pts = net.pts
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        const bx = p.x + (reduced ? 0 : Math.sin(t * p.wx + p.ph) * p.ax)
        const by = p.y + (reduced ? 0 : Math.cos(t * p.wy + p.ph * 1.3) * p.ay)
        let tx = parX * p.depth, ty = parY * p.depth
        if (influence > 0) {
          const dx = bx - sp.x, dy = by - sp.y
          const d = Math.hypot(dx, dy)
          if (d < radius && d > 0.001) {
            const f = (1 - d / radius) ** 2 * push * influence * (p.hub ? 0.3 : 1)
            tx += (dx / d) * f
            ty += (dy / d) * f
          }
        }
        p.ox += (tx - p.ox) * ease
        p.oy += (ty - p.oy) * ease
        if (!moving && (Math.abs(tx - p.ox) > 0.05 || Math.abs(ty - p.oy) > 0.05)) moving = true
        p.px = bx + p.ox
        p.py = by + p.oy
      }
      return moving
    }

    function render() {
      ensurePalette()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      // Soft hub glow (cached gradient, one fill).
      ctx.globalAlpha = 1
      ctx.fillStyle = pal.hubGlow
      ctx.fillRect(cx - pal.hubR, cy - pal.hubR, pal.hubR * 2, pal.hubR * 2)

      // Lines: bucket by colour and alpha level, then one stroke per bucket.
      const pts = net.pts, links = net.links
      const radius = interactionRadius(w, h)
      for (let c = 0; c < 3; c++) bucketLen[c].fill(0)
      for (let i = 0; i < links.length; i += 2) {
        const a = pts[links[i]], b = pts[links[i + 1]]
        let al = Math.min(a.a, b.a) * (1 - Math.max(a.rn, b.rn) * 0.35)
        if (influence > 0) {
          // Links near the cursor brighten a little, so the network visibly responds.
          const mx = (a.px + b.px) / 2 - sp.x, my = (a.py + b.py) / 2 - sp.y
          const d = Math.hypot(mx, my)
          if (d < radius) al = Math.min(1, al + (1 - d / radius) * 0.45 * influence)
        }
        const lvl = Math.min(ALPHA_LEVELS - 1, Math.floor(al * ALPHA_LEVELS))
        const arr = buckets[a.c][lvl]
        let n = bucketLen[a.c][lvl]
        arr[n++] = a.px; arr[n++] = a.py; arr[n++] = b.px; arr[n++] = b.py
        bucketLen[a.c][lvl] = n
      }
      ctx.lineWidth = 0.6
      for (let c = 0; c < 3; c++) {
        ctx.strokeStyle = pal.stroke[c]
        for (let l = 0; l < ALPHA_LEVELS; l++) {
          const n = bucketLen[c][l]
          if (!n) continue
          const arr = buckets[c][l]
          ctx.globalAlpha = pal.lineAlpha * ((l + 0.5) / ALPHA_LEVELS)
          ctx.beginPath()
          for (let k = 0; k < n; k += 4) { ctx.moveTo(arr[k], arr[k + 1]); ctx.lineTo(arr[k + 2], arr[k + 3]) }
          ctx.stroke()
        }
      }

      // Glow sprites for a few accent particles (pre-rendered, no shadowBlur).
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        if (!p.glow) continue
        ctx.globalAlpha = p.a
        ctx.drawImage(pal.sprites[p.c], p.px * dpr - pal.spriteR, p.py * dpr - pal.spriteR)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      // Particles: one path per colour and brightness band.
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = pal.stroke[c]
        for (let band = 0; band < 3; band++) {
          ctx.globalAlpha = 0.45 + band * 0.25
          ctx.beginPath()
          let any = false
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i]
            if (p.c !== c || Math.min(2, Math.floor(p.a * 3)) !== band) continue
            ctx.moveTo(p.px + p.r, p.py)
            ctx.arc(p.px, p.py, p.r, 0, TAU)
            any = true
          }
          if (any) ctx.fill()
        }
      }

      // Bright hub core.
      ctx.globalAlpha = 1
      ctx.fillStyle = pal.coreColor
      ctx.beginPath(); ctx.arc(pts[0].px, pts[0].py, 2.2, 0, TAU); ctx.fill()
    }

    function drawFrame(t, once = false) {
      if (!once) {
        rafId = 0
        if (!documentVisible || !inView || reduced) return
        rafId = requestAnimationFrame(drawFrame)
        // Full rate only while interacting or settling; ambient drift runs at ~30fps.
        const gap = settling || influence > 0 ? ACTIVE_FRAME * 0.75 : IDLE_FRAME * 0.9
        if (lastDraw && t - lastDraw < gap) return
      }
      const dt = lastTime ? Math.min(t - lastTime, 100) : 16.7
      lastTime = t
      lastDraw = t
      if (!net) return
      settling = update(t, once ? 1000 : dt)
      render()
    }

    function start() {
      if (!rafId && documentVisible && inView && !reduced) {
        lastTime = 0
        lastDraw = 0
        rafId = requestAnimationFrame(drawFrame)
      }
    }

    function stop() {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = 0
    }

    // Theme / mode changes: the running loop picks them up itself; a static frame needs a redraw.
    redrawRef.current = () => {
      if (net && !rafId) drawFrame(performance.now(), true)
    }

    function onMove(e) {
      const r = canvas.getBoundingClientRect()
      ptr.x = e.clientX - r.left
      ptr.y = e.clientY - r.top
      if (!ptr.inside) {
        // Start the smoothed pointer where the cursor enters, so nothing jumps.
        ptr.inside = true
        if (influence < 0.05) { sp.x = ptr.x; sp.y = ptr.y }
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
        for (const p of net?.pts || []) { p.ox = 0; p.oy = 0 }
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
