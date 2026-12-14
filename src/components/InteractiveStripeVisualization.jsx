import { useEffect, useRef } from 'react'
import { VIZ_THEMES } from './vizThemes'

// Palette colours are sampled into fixed buckets so every colour-dependent gradient and colour
// string is created once per theme instead of once per ray per frame. 96 buckets over a 6-stop
// palette is ~1/16 of the distance between neighbouring palette colours: visually continuous.
const COLOR_BUCKETS = 96
const DENSITY_CAP = 1.5
const BASE_FRAME = 1000 / 60 // smoothing/drift constants were tuned per 60fps frame
const MIN_FRAME_GAP = BASE_FRAME * 0.75 // caps high-refresh displays at ~60fps
const TAU = Math.PI * 2

function paletteAt(palette, t) {
  const n = palette.length
  const s = ((t % 1 + 1) % 1) * n
  const i = Math.floor(s)
  const f = s - i
  const a = palette[i]
  const b = palette[(i + 1) % n]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
}

function toRgb(c) {
  return `${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])}`
}

function bucketOf(t) {
  const k = Math.floor((t - Math.floor(t)) * COLOR_BUCKETS)
  return k >= COLOR_BUCKETS ? 0 : k
}

function buildScene(w, h) {
  const dim = Math.min(w, h)
  const count = w > 640 ? 480 : 240
  const rays = Array.from({ length: count }, (_, i) => {
    const t = i / count
    const jitter = (Math.random() - 0.5) * (Math.PI * 2 / count) * 2.6
    return {
      baseAngle: t * Math.PI * 2 + jitter,
      length: dim * (0.3 + Math.random() * 1.05),
      speed: 0.22 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
      waveMag: 0.007 + Math.random() * 0.016,
      dotT: 0.72 + Math.random() * 0.26,
      dotR: 1.0 + Math.random() * 3.2,
      lineW: 0.3 + Math.random() * 0.95,
      alpha: 0.15 + Math.random() * 0.56,
      colorT: t,
    }
  })
  const nodes = Array.from({ length: 14 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.000042,
    vy: (Math.random() - 0.5) * 0.000042,
    r: 2.5 + Math.random() * 5,
    alpha: 0.34 + Math.random() * 0.44,
    colorT: i / 14,
  }))
  return { rays, nodes }
}

/**
 * Gradients are built once per theme in unit coordinates and positioned with setTransform:
 * canvas gradients are interpreted in the transform active at draw time. Per-ray / per-node
 * opacity moves from the colour stops into globalAlpha, which multiplies them identically.
 */
function createThemeCache(ctx, theme) {
  const rgb = Array.from({ length: COLOR_BUCKETS }, (_, k) => toRgb(paletteAt(theme.palette, (k + 0.5) / COLOR_BUCKETS)))

  const solid = rgb.map((c) => `rgb(${c})`)

  // Ray: unit segment (0,0) → (1,0); stops were al*0, al*0.26, al*0.82, al*1.
  const rayGradients = rgb.map((c) => {
    const g = ctx.createLinearGradient(0, 0, 1, 0)
    g.addColorStop(0, `rgba(${c},0)`)
    g.addColorStop(0.28, `rgba(${c},0.26)`)
    g.addColorStop(0.72, `rgba(${c},0.82)`)
    g.addColorStop(1, `rgba(${c},1)`)
    return g
  })

  // Floating node glow: unit circle; stops were alpha*0.58, alpha*0.16, transparent.
  const nodeGradients = rgb.map((c) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, `rgba(${c},0.58)`)
    g.addColorStop(0.4, `rgba(${c},0.16)`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    return g
  })

  const haloAlphas = [0.09, 0.07, 0.064]
  const haloGradients = theme.halos.map((hc, i) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, `rgba(${hc.join(',')},${haloAlphas[i]})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    return g
  })

  const [cr, cg, cb] = theme.core
  const coreInner = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  coreInner.addColorStop(0, 'rgba(218,214,255,0.97)')
  coreInner.addColorStop(0.42, `rgba(${cr},${cg},${cb},0.64)`)
  coreInner.addColorStop(1, `rgba(${cr},${cg},${cb},0)`)

  const coreOuter = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  coreOuter.addColorStop(0, `rgba(${cr},${cg},${cb},0.22)`)
  coreOuter.addColorStop(0.5, `rgba(${cr},${cg},${cb},0.07)`)
  coreOuter.addColorStop(1, 'rgba(0,0,0,0)')

  return { theme, solid, rayGradients, nodeGradients, haloGradients, coreInner, coreOuter }
}

function InteractiveStripeVisualization({ themeKey = 'stripe' }) {
  const canvasRef = useRef(null)
  const themeRef = useRef(VIZ_THEMES[themeKey] || VIZ_THEMES.stripe)

  useEffect(() => {
    themeRef.current = VIZ_THEMES[themeKey] || VIZ_THEMES.stripe
  }, [themeKey])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    const container = canvas.parentElement
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0, h = 0, dpr = 1
    let rays = [], floatNodes = []
    let background = null
    let cache = null
    let rafId = 0
    let lastTime = 0
    let documentVisible = !document.hidden
    let inView = false
    let reduced = motionQuery.matches
    const ptr = { x: 0, y: 0, active: false }
    const sPtr = { x: 0, y: 0 }

    function setup() {
      const rect = container.getBoundingClientRect()
      const nextDpr = Math.min(window.devicePixelRatio || 1, DENSITY_CAP)
      const nextW = Math.max(rect.width, 300)
      const nextH = Math.max(rect.height, 200)
      // ResizeObserver also fires on observe() and for sub-pixel jitter: only rebuild on a real change.
      if (Math.round(nextW) === Math.round(w) && Math.round(nextH) === Math.round(h) && nextDpr === dpr && rays.length) return

      w = nextW
      h = nextH
      dpr = nextDpr
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ptr.x = w / 2; ptr.y = h / 2
      sPtr.x = ptr.x; sPtr.y = ptr.y
      const scene = buildScene(w, h)
      rays = scene.rays
      floatNodes = scene.nodes

      // Static backdrop gradient depends only on size, not on time or theme.
      const ox = w / 2, oy = h / 2
      background = ctx.createRadialGradient(ox, oy, 0, ox, oy, Math.max(w, h) * 0.86)
      background.addColorStop(0, '#111648')
      background.addColorStop(0.4, '#080c2e')
      background.addColorStop(0.76, '#04061c')
      background.addColorStop(1, '#02030c')
    }

    // Unit circle at (x, y) scaled to radius r, in CSS px.
    function fillCircle(x, y, r) {
      ctx.setTransform(dpr * r, 0, 0, dpr * r, dpr * x, dpr * y)
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill()
    }

    function drawBackground(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalAlpha = 1
      ctx.fillStyle = background
      ctx.fillRect(0, 0, w, h)

      const d = t * 0.000013
      const offsets = [
        { rx: 0.22 + Math.sin(d) * 0.1, ry: 0.25 + Math.cos(d * 0.8) * 0.09 },
        { rx: 0.78 + Math.sin(d * 0.72) * 0.09, ry: 0.24 + Math.cos(d) * 0.11 },
        { rx: 0.5 + Math.sin(d * 0.53) * 0.13, ry: 0.76 + Math.cos(d * 0.88) * 0.09 },
      ]
      const br = Math.min(w, h) * 0.46
      cache.haloGradients.forEach((gradient, i) => {
        ctx.fillStyle = gradient
        fillCircle(offsets[i].rx * w, offsets[i].ry * h, br)
      })
    }

    function drawRays(ox, oy, t, colorDrift) {
      const mAng = Math.atan2(sPtr.x - ox, -(sPtr.y - oy))
      const mDist = Math.hypot(sPtr.x - ox, sPtr.y - oy)
      const mStr = ptr.active ? Math.min(1, mDist / (Math.min(w, h) * 0.46)) * 0.42 : 0
      const { rayGradients, solid } = cache
      let lastBucket = -1

      for (let i = 0; i < rays.length; i++) {
        const ray = rays[i]
        const wave =
          Math.sin(t * 0.001 * ray.speed + ray.phase) * ray.waveMag +
          Math.sin(t * 0.00046 * ray.speed + ray.phase * 1.38) * ray.waveMag * 0.38

        let dA = mAng - ray.baseAngle
        while (dA > Math.PI) dA -= TAU
        while (dA < -Math.PI) dA += TAU
        const fall = Math.max(0, 1 - Math.abs(dA) / (Math.PI * 0.38))
        const ang = ray.baseAngle + wave + dA * fall * mStr * 0.25
        const len = ray.length * (1 + fall * mStr * 0.44)
        const sin = Math.sin(ang)
        const cos = Math.cos(ang)
        const al = ray.alpha
        const bucket = bucketOf(ray.colorT + colorDrift)

        // Line: map the unit segment onto origin → (sin, -cos) * len. The perpendicular axis keeps
        // unit length, so lineWidth stays in CSS px exactly as before.
        ctx.setTransform(dpr * sin * len, -dpr * cos * len, dpr * cos, dpr * sin, dpr * ox, dpr * oy)
        if (bucket !== lastBucket) {
          ctx.strokeStyle = rayGradients[bucket]
          ctx.fillStyle = solid[bucket]
          lastBucket = bucket
        }
        ctx.globalAlpha = al
        ctx.lineWidth = ray.lineW
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1, 0); ctx.stroke()

        // Dot halo + dot, drawn per ray in the original order so overlaps composite identically.
        const dx = ox + sin * len * ray.dotT
        const dy = oy - cos * len * ray.dotT
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.globalAlpha = al * 0.13
        ctx.beginPath(); ctx.arc(dx, dy, ray.dotR * 5, 0, TAU); ctx.fill()
        ctx.globalAlpha = al * 0.9
        ctx.beginPath(); ctx.arc(dx, dy, ray.dotR, 0, TAU); ctx.fill()
      }
    }

    function drawFloatNodes(colorDrift, step) {
      const { nodeGradients, solid } = cache
      for (let i = 0; i < floatNodes.length; i++) {
        const node = floatNodes[i]
        node.x = ((node.x + node.vx * step) % 1 + 1) % 1
        node.y = ((node.y + node.vy * step) % 1 + 1) % 1
        const nx = node.x * w, ny = node.y * h
        const bucket = bucketOf(node.colorT + colorDrift * 0.5)
        ctx.globalAlpha = node.alpha
        ctx.fillStyle = nodeGradients[bucket]
        fillCircle(nx, ny, node.r * 6)
        ctx.fillStyle = solid[bucket]
        fillCircle(nx, ny, node.r)
      }
    }

    function drawCore(ox, oy, t) {
      const pulse = 1 + Math.sin(t * 0.00172) * 0.22
      ctx.globalAlpha = 1
      ctx.fillStyle = cache.coreInner
      fillCircle(ox, oy, 30 * pulse)
      ctx.fillStyle = cache.coreOuter
      fillCircle(ox, oy, 72 * pulse)
    }

    function drawFrame(t) {
      rafId = 0
      if (!documentVisible || !inView || reduced) return
      rafId = requestAnimationFrame(drawFrame)
      if (lastTime && t - lastTime < MIN_FRAME_GAP) return
      const step = lastTime ? Math.min((t - lastTime) / BASE_FRAME, 4) : 1
      lastTime = t

      if (!cache || cache.theme !== themeRef.current) cache = createThemeCache(ctx, themeRef.current)

      const ease = 1 - (1 - 0.065) ** step
      sPtr.x += (ptr.x - sPtr.x) * ease
      sPtr.y += (ptr.y - sPtr.y) * ease
      const ox = w / 2, oy = h / 2
      const colorDrift = t * 0.000024

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      drawBackground(t)
      drawRays(ox, oy, t, colorDrift)
      drawFloatNodes(colorDrift, step)
      drawCore(ox, oy, t)
      ctx.globalAlpha = 1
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

    function onMove(e) {
      const r = canvas.getBoundingClientRect()
      ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top
      ptr.active = true
      start()
    }

    function onLeave() { ptr.active = false }

    function onVis() {
      documentVisible = !document.hidden
      if (documentVisible) start()
      else stop()
    }

    function onMotionPreference(event) {
      reduced = event.matches
      if (!reduced) { start(); return }
      stop()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }

    const ro = new ResizeObserver(setup)
    const io = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting)
      if (inView) start()
      else stop()
    }, { rootMargin: '120px 0px' })

    setup()
    ro.observe(container)
    io.observe(container)

    canvas.addEventListener('pointermove', onMove, { passive: true })
    canvas.addEventListener('pointerleave', onLeave)
    document.addEventListener('visibilitychange', onVis)
    motionQuery.addEventListener('change', onMotionPreference)

    return () => {
      ro.disconnect()
      io.disconnect()
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', onVis)
      motionQuery.removeEventListener('change', onMotionPreference)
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
