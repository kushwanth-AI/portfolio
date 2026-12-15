import { useEffect, useRef } from 'react'

// Indigo, violet, soft cyan and blue: the site's accent family (no pink/neon).
const COLORS = ['#635BFF', '#8B7CF6', '#6FD3E8', '#5B8DEF']
const RGB = COLORS.map((hex) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16)))

// Lines are stroked with the mid colour of the two node colours instead of a per-line gradient.
// Pair colours are computed once; line opacity is quantised so lines can be batched into few strokes.
const PAIR_COLORS = RGB.map((a) => RGB.map((b) => a.map((value, index) => Math.round((value + b[index]) / 2)).join(',')))
const ALPHA_LEVELS = 12

const LINK_DISTANCE = 132
const LINK_DISTANCE_SQ = LINK_DISTANCE * LINK_DISTANCE
const POINTER_RADIUS = 170
const POINTER_RADIUS_SQ = POINTER_RADIUS * POINTER_RADIUS

// Original rendering: shadowBlur 14 (device px, unaffected by the canvas transform) at density <= 1.6.
const ORIGINAL_DENSITY_CAP = 1.6
const ORIGINAL_SHADOW_BLUR = 14
const DENSITY_CAP = 1.25
const SPRITE_RADIUS = 2 // reference dot radius the glow sprite is rendered at, in CSS px
const FRAME_INTERVAL = 1000 / 30
const BASE_FRAME = 1000 / 60 // physics constants were tuned per 60fps frame

function createGlowSprite(color, density, blurCss) {
  // Pre-render "dot + shadowBlur glow" once per colour; drawn with drawImage every frame afterwards.
  const pad = Math.ceil(blurCss * 2 + SPRITE_RADIUS + 2)
  const sizeCss = pad * 2
  const sprite = document.createElement('canvas')
  sprite.width = Math.ceil(sizeCss * density)
  sprite.height = sprite.width
  const ctx = sprite.getContext('2d')
  ctx.setTransform(density, 0, 0, density, 0, 0)
  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = blurCss * density
  ctx.beginPath()
  ctx.arc(pad, pad, SPRITE_RADIUS, 0, Math.PI * 2)
  ctx.fill()
  return { canvas: sprite, sizeCss }
}

function InteractiveNetworkBackground() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const pointer = { x: -1000, y: -1000, active: false }
    const nodes = []
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let sprites = []
    let frame = 0
    let lastTime = 0
    let width = 0
    let height = 0
    let visible = !document.hidden
    let reduced = motionQuery.matches

    // Reusable segment lists, one per (colour pair, alpha level), so each bucket is a single stroke() call.
    const buckets = new Map()

    function populateNodes() {
      const isSmall = width < 680
      const targetCount = reduced ? 0 : isSmall ? 28 : Math.min(78, Math.floor(width / 18))
      nodes.length = 0

      for (let index = 0; index < targetCount; index += 1) {
        const colorIndex = index % COLORS.length
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.34,
          vy: (Math.random() - 0.5) * 0.34,
          radius: Math.random() * 1.8 + 0.8,
          colorIndex,
        })
      }
    }

    function resize() {
      const deviceRatio = window.devicePixelRatio || 1
      const density = Math.min(deviceRatio, DENSITY_CAP)
      const previousWidth = width
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * density)
      canvas.height = Math.floor(height * density)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(density, 0, 0, density, 0, 0)

      // Keep the glow the same visual size as the original shadowBlur rendering.
      const blurCss = ORIGINAL_SHADOW_BLUR / Math.min(deviceRatio, ORIGINAL_DENSITY_CAP)
      sprites = COLORS.map((color) => createGlowSprite(color, density, blurCss))

      // Mobile browsers fire resize when the address bar shows/hides (height-only change):
      // keep the existing nodes in that case instead of regenerating the whole field.
      if (width !== previousWidth || nodes.length === 0) {
        populateNodes()
      } else {
        nodes.forEach((node) => {
          if (node.y > height + 20) node.y = Math.random() * height
        })
      }
    }

    function draw(time) {
      if (!visible || reduced) {
        frame = 0
        return
      }

      frame = requestAnimationFrame(draw)
      if (lastTime && time - lastTime < FRAME_INTERVAL - 2) return
      const step = lastTime ? Math.min((time - lastTime) / BASE_FRAME, 4) : 1
      lastTime = time
      const damping = 0.992 ** step

      for (let index = 0; index < nodes.length; index += 1) {
        const node = nodes[index]
        if (pointer.active) {
          const dx = node.x - pointer.x
          const dy = node.y - pointer.y
          const distanceSq = dx * dx + dy * dy
          if (distanceSq < POINTER_RADIUS_SQ) {
            const distance = Math.sqrt(distanceSq)
            const force = ((POINTER_RADIUS - distance) / POINTER_RADIUS) * 0.025 * step
            node.vx += (dx / Math.max(distance, 1)) * force
            node.vy += (dy / Math.max(distance, 1)) * force
          }
        }

        node.x += node.vx * step
        node.y += node.vy * step
        node.vx *= damping
        node.vy *= damping

        if (node.x < -20) node.x = width + 20
        if (node.x > width + 20) node.x = -20
        if (node.y < -20) node.y = height + 20
        if (node.y > height + 20) node.y = -20
      }

      buckets.forEach((segments) => { segments.length = 0 })
      for (let index = 0; index < nodes.length; index += 1) {
        const node = nodes[index]
        for (let nextIndex = index + 1; nextIndex < nodes.length; nextIndex += 1) {
          const next = nodes[nextIndex]
          const dx = node.x - next.x
          if (dx > LINK_DISTANCE || dx < -LINK_DISTANCE) continue
          const dy = node.y - next.y
          if (dy > LINK_DISTANCE || dy < -LINK_DISTANCE) continue
          const distanceSq = dx * dx + dy * dy
          if (distanceSq >= LINK_DISTANCE_SQ) continue

          const level = Math.ceil((1 - Math.sqrt(distanceSq) / LINK_DISTANCE) * ALPHA_LEVELS)
          const a = Math.min(node.colorIndex, next.colorIndex)
          const b = Math.max(node.colorIndex, next.colorIndex)
          const key = (a * COLORS.length + b) * (ALPHA_LEVELS + 1) + level
          let segments = buckets.get(key)
          if (!segments) {
            segments = []
            buckets.set(key, segments)
          }
          segments.push(node.x, node.y, next.x, next.y)
        }
      }

      context.clearRect(0, 0, width, height)
      context.globalCompositeOperation = 'lighter'
      context.lineWidth = 1

      buckets.forEach((segments, key) => {
        if (!segments.length) return
        const level = key % (ALPHA_LEVELS + 1)
        const pair = Math.floor(key / (ALPHA_LEVELS + 1))
        const a = Math.floor(pair / COLORS.length)
        const b = pair % COLORS.length
        context.strokeStyle = `rgba(${PAIR_COLORS[a][b]},${((level / ALPHA_LEVELS) * 0.22).toFixed(3)})`
        context.beginPath()
        for (let index = 0; index < segments.length; index += 4) {
          context.moveTo(segments[index], segments[index + 1])
          context.lineTo(segments[index + 2], segments[index + 3])
        }
        context.stroke()
      })

      for (let index = 0; index < nodes.length; index += 1) {
        const node = nodes[index]
        const sprite = sprites[node.colorIndex]
        const scale = node.radius / SPRITE_RADIUS
        const size = sprite.sizeCss * scale
        context.drawImage(sprite.canvas, node.x - size / 2, node.y - size / 2, size, size)
      }

      context.globalCompositeOperation = 'source-over'
    }

    function start() {
      if (!frame && visible && !reduced) {
        lastTime = 0
        frame = requestAnimationFrame(draw)
      }
    }

    function stop() {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
    }

    function movePointer(event) {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.active = true
      start()
    }

    function leavePointer() {
      pointer.active = false
      pointer.x = -1000
      pointer.y = -1000
    }

    function handleVisibility() {
      visible = !document.hidden
      if (visible) start()
      else stop()
    }

    function handleMotionPreference(event) {
      reduced = event.matches
      stop()
      nodes.length = 0
      resize()
      if (reduced) context.clearRect(0, 0, width, height)
      start()
    }

    let resizeFrame = 0
    function scheduleResize() {
      if (resizeFrame) return
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0
        resize()
      })
    }

    resize()
    start()

    window.addEventListener('resize', scheduleResize)
    window.addEventListener('pointermove', movePointer, { passive: true })
    window.addEventListener('pointerleave', leavePointer)
    document.addEventListener('visibilitychange', handleVisibility)
    motionQuery.addEventListener('change', handleMotionPreference)

    return () => {
      window.removeEventListener('resize', scheduleResize)
      window.removeEventListener('pointermove', movePointer)
      window.removeEventListener('pointerleave', leavePointer)
      document.removeEventListener('visibilitychange', handleVisibility)
      motionQuery.removeEventListener('change', handleMotionPreference)
      if (resizeFrame) cancelAnimationFrame(resizeFrame)
      stop()
    }
  }, [])

  return <canvas className="interactive-network-bg" ref={canvasRef} aria-hidden="true" />
}

export default InteractiveNetworkBackground
