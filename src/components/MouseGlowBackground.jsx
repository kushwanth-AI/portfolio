import { useEffect, useRef } from 'react'

const BLOB_DEFS = [
  { rx: 0.14, ry: 0.28, speed: 0.00028, phase: 0, color: [99, 91, 255] },
  { rx: 0.86, ry: 0.18, speed: 0.00041, phase: 1.9, color: [111, 211, 232] },
  { rx: 0.58, ry: 0.78, speed: 0.00033, phase: 3.2, color: [139, 124, 246] },
  { rx: 0.22, ry: 0.72, speed: 0.00024, phase: 5.1, color: [91, 141, 239] },
].map((b) => ({
  ...b,
  // Gradient stop colours never change: build the strings once instead of every frame.
  inner: `rgba(${b.color.join(',')}, 0.068)`,
  mid: `rgba(${b.color.join(',')}, 0.024)`,
}))

const DENSITY_CAP = 1.25 // soft gradients and faint 0.6px lines do not need full retina density
const OVERSCAN = 0.3 // extra canvas above/below the viewport, as a fraction of viewport height

/**
 * The effect is laid out over the whole Projects section (several thousand px tall), but the
 * canvas only covers the part of the section around the viewport. It is moved with a transform
 * and draws with a vertical offset, so the scene keeps its original section-wide coordinates.
 */
function MouseGlowBackground() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const section = canvas?.parentElement?.parentElement
    if (!canvas || !section) return undefined

    const ctx = canvas.getContext('2d')
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)')
    let reduced = motionQuery.matches
    let finePointer = pointerQuery.matches
    let documentVisible = !document.hidden
    let inView = false
    let sectionW = 0
    let sectionH = 0
    let canvasH = 0
    let dpr = 1
    let offsetY = -1
    // Section position in document coordinates and the last scroll position, kept up to date by
    // resize/scroll events, so the per-frame window check never forces a synchronous layout.
    let sectionTop = 0
    let scrollTop = window.scrollY
    let frame = 0
    let scrollFrame = 0
    const staticTime = performance.now()
    const mouse = { x: -9999, y: -9999, active: false }
    const smooth = { x: -9999, y: -9999 }

    const nodes = Array.from({ length: 22 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00009,
      vy: (Math.random() - 0.5) * 0.00009,
      r: 1.4 + Math.random() * 1.6,
    }))

    canvas.style.willChange = 'transform'

    function animating() {
      return finePointer && inView && documentVisible && !reduced
    }

    function resize() {
      sectionW = Math.max(section.offsetWidth, 320)
      sectionH = Math.max(section.offsetHeight, 200)
      dpr = Math.min(window.devicePixelRatio || 1, DENSITY_CAP)
      canvasH = Math.min(sectionH, Math.ceil(window.innerHeight * (1 + OVERSCAN * 2)))
      canvas.width = Math.round(sectionW * dpr)
      canvas.height = Math.round(canvasH * dpr)
      canvas.style.width = `${sectionW}px`
      canvas.style.height = `${canvasH}px`
      measurePosition()
      offsetY = -1
    }

    function measurePosition() {
      scrollTop = window.scrollY
      sectionTop = section.getBoundingClientRect().top + scrollTop
    }

    // Moves the canvas window when the viewport is no longer fully covered. Returns true if moved.
    function updateWindow() {
      const viewTop = scrollTop - sectionTop
      const viewBottom = viewTop + window.innerHeight
      // Re-centre while at least half of the overscan is still left, so fast scrolls never expose an edge.
      const margin = window.innerHeight * OVERSCAN * 0.5
      const covered = offsetY >= 0 &&
        (viewTop >= offsetY + margin || offsetY === 0) &&
        (viewBottom <= offsetY + canvasH - margin || offsetY + canvasH >= sectionH)
      if (covered) return false

      const maxOffset = Math.max(0, sectionH - canvasH)
      const next = Math.round(Math.min(Math.max(viewTop - window.innerHeight * OVERSCAN, 0), maxOffset))
      if (next === offsetY) return false
      offsetY = next
      canvas.style.transform = `translate3d(0, ${offsetY}px, 0)`
      return true
    }

    function render(time, advance) {
      const width = sectionW
      const height = sectionH

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(dpr, 0, 0, dpr, 0, -offsetY * dpr)

      if (advance) {
        smooth.x += (mouse.x - smooth.x) * 0.055
        smooth.y += (mouse.y - smooth.y) * 0.055
      }

      BLOB_DEFS.forEach((b) => {
        const t = time * b.speed
        const bx = (b.rx + Math.sin(t + b.phase) * 0.09) * width
        const by = (b.ry + Math.cos(t * 0.74 + b.phase) * 0.07) * height
        const r = Math.min(width, height) * 0.46
        if (by + r < offsetY || by - r > offsetY + canvasH) return

        const g = ctx.createRadialGradient(bx, by, 0, bx, by, r)
        g.addColorStop(0, b.inner)
        g.addColorStop(0.52, b.mid)
        g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(bx, by, r, 0, Math.PI * 2)
        ctx.fill()
      })

      if (mouse.active && smooth.x > 0 && smooth.x < width) {
        const r = Math.min(width, height) * 0.36
        const mg = ctx.createRadialGradient(smooth.x, smooth.y, 0, smooth.x, smooth.y, r)
        mg.addColorStop(0, 'rgba(99, 91, 255, 0.11)')
        mg.addColorStop(0.38, 'rgba(111, 211, 232, 0.045)')
        mg.addColorStop(1, 'rgba(99, 91, 255, 0)')
        ctx.fillStyle = mg
        ctx.beginPath()
        ctx.arc(smooth.x, smooth.y, r, 0, Math.PI * 2)
        ctx.fill()
      }

      if (advance) {
        nodes.forEach((n) => {
          n.x += n.vx
          n.y += n.vy
          if (n.x < 0 || n.x > 1) n.vx *= -1
          if (n.y < 0 || n.y > 1) n.vy *= -1
        })
      }

      const maxDist = Math.min(width, height) * 0.19
      const top = offsetY - maxDist
      const bottom = offsetY + canvasH + maxDist
      ctx.strokeStyle = '#635BFF'
      ctx.lineWidth = 0.6
      for (let i = 0; i < nodes.length; i++) {
        const ax = nodes[i].x * width
        const ay = nodes[i].y * height
        if (ay < top || ay > bottom) continue
        for (let j = i + 1; j < nodes.length; j++) {
          const bx = nodes[j].x * width
          const by = nodes[j].y * height
          const dist = Math.hypot(ax - bx, ay - by)
          if (dist < maxDist) {
            ctx.globalAlpha = (1 - dist / maxDist) * 0.18
            ctx.beginPath()
            ctx.moveTo(ax, ay)
            ctx.lineTo(bx, by)
            ctx.stroke()
          }
        }
      }

      ctx.globalAlpha = 0.18
      ctx.fillStyle = '#635BFF'
      nodes.forEach((n) => {
        const ny = n.y * height
        if (ny < offsetY - n.r || ny > offsetY + canvasH + n.r) return
        ctx.beginPath()
        ctx.arc(n.x * width, ny, n.r, 0, Math.PI * 2)
        ctx.fill()
      })
      ctx.globalAlpha = 1
    }

    function draw(time) {
      if (!animating()) { frame = 0; return }
      updateWindow()
      render(time, true)
      frame = requestAnimationFrame(draw)
    }

    // Static rendering (touch devices): one frame, redrawn only when the canvas window moves.
    function drawStatic(force) {
      if (reduced || !inView) return
      if (updateWindow() || force) render(staticTime, false)
    }

    function start() {
      if (frame) return
      if (animating()) frame = requestAnimationFrame(draw)
      else drawStatic(true)
    }

    function stop() {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
    }

    function refresh() {
      stop()
      if (reduced) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        return
      }
      start()
    }

    function handleScroll() {
      scrollTop = window.scrollY
      if (frame || scrollFrame || reduced || !inView) return
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0
        drawStatic(false)
      })
    }

    function handleMove(e) {
      const rect = section.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
      mouse.active = true
    }

    function handleLeave() {
      mouse.active = false
    }

    function handleVisibility() {
      documentVisible = !document.hidden
      refresh()
    }

    function handleMotionPreference(event) {
      reduced = event.matches
      refresh()
    }

    function handlePointerType(event) {
      finePointer = event.matches
      refresh()
    }

    function handleResize() {
      resize()
      if (!frame) drawStatic(true)
    }

    // Content above the section changing height moves the section without resizing it; the
    // document height changes with it, so re-read the cached position then.
    function handleDocumentResize() {
      measurePosition()
      if (!frame) drawStatic(false)
    }

    // Section size changes (ResizeObserver) and viewport height changes (window resize) both resize the canvas.
    const resizeObserver = new ResizeObserver(handleResize)
    const documentObserver = new ResizeObserver(handleDocumentResize)
    const intersectionObserver = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting)
      refresh()
    })

    resize()
    resizeObserver.observe(section)
    documentObserver.observe(document.body)
    intersectionObserver.observe(section)
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleResize)
    section.addEventListener('pointermove', handleMove, { passive: true })
    section.addEventListener('pointerleave', handleLeave)
    document.addEventListener('visibilitychange', handleVisibility)
    motionQuery.addEventListener('change', handleMotionPreference)
    pointerQuery.addEventListener('change', handlePointerType)

    return () => {
      resizeObserver.disconnect()
      documentObserver.disconnect()
      intersectionObserver.disconnect()
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleResize)
      section.removeEventListener('pointermove', handleMove)
      section.removeEventListener('pointerleave', handleLeave)
      document.removeEventListener('visibilitychange', handleVisibility)
      motionQuery.removeEventListener('change', handleMotionPreference)
      pointerQuery.removeEventListener('change', handlePointerType)
      if (scrollFrame) cancelAnimationFrame(scrollFrame)
      stop()
    }
  }, [])

  return (
    <div className="mouse-glow-bg" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  )
}

export default MouseGlowBackground
