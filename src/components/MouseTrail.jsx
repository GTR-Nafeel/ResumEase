import { useEffect, useRef } from 'react'

/** A tapering teal ribbon behind the pointer that sheds small squares, like data coming off the robot's screen.
 *  Pressing sends out an orange burst. Off for touch, for reduced motion, and from Settings. */
export default function MouseTrail() {
  const ref = useRef(null)
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const cv = ref.current, g = cv.getContext('2d')
    let pts = [], bits = [], frame = 0, last = null
    const size = () => { const r = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * r; cv.height = innerHeight * r; g.setTransform(r, 0, 0, r, 0, 0) }
    const LIFE = 420
    const draw = (now) => {
      g.clearRect(0, 0, innerWidth, innerHeight)
      pts = pts.filter((p) => now - p.t < LIFE)
      g.lineCap = 'round'
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], k = 1 - (now - b.t) / LIFE
        g.strokeStyle = `rgb(${33 + 100 * (1 - k)} ${160 + 50 * (1 - k)} ${180 + 45 * (1 - k)} / ${k * .75})`
        g.lineWidth = 1 + k * 7
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke()
      }
      bits = bits.filter((b) => now - b.t < b.life)
      for (const b of bits) {
        const k = (now - b.t) / b.life, s = b.s * (1 - k)
        g.globalAlpha = 1 - k; g.fillStyle = b.c
        g.fillRect(b.x + b.vx * k - s / 2, b.y + b.vy * k + 14 * k * k - s / 2, s, s)
      }
      g.globalAlpha = 1
      frame = pts.length || bits.length ? requestAnimationFrame(draw) : 0
    }
    const wake = () => { frame ||= requestAnimationFrame(draw) }
    const spark = (x, y, n, power, colors) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = power * (.4 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 3 + Math.random() * 4, t: performance.now(), life: 450 + Math.random() * 350, c: colors[(Math.random() * colors.length) | 0] }) } }
    const moveTo = (e) => {
      if (e.pointerType === 'touch') return
      const p = { x: e.clientX, y: e.clientY, t: performance.now() }
      pts.push(p)
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 34) { spark(p.x, p.y, 1, 16, ['#2195a9', '#6fd6e4', '#ff923c']); last = p }
      wake()
    }
    const press = (e) => { if (e.pointerType !== 'touch') { spark(e.clientX, e.clientY, 12, 46, ['#ffd340', '#ff923c', '#6fd6e4']); wake() } }
    const leave = () => { last = null }
    size()
    addEventListener('resize', size); addEventListener('pointermove', moveTo, { passive: true }); addEventListener('pointerdown', press, { passive: true }); document.addEventListener('pointerleave', leave)
    return () => { cancelAnimationFrame(frame); removeEventListener('resize', size); removeEventListener('pointermove', moveTo); removeEventListener('pointerdown', press); document.removeEventListener('pointerleave', leave) }
  }, [])
  return <canvas ref={ref} aria-hidden="true" className="fixed inset-0 w-full h-full pointer-events-none z-50 print:hidden" />
}
