import { useEffect, useRef } from 'react'
import face from '../assets/robot-face.png'
import left from '../assets/eye-left.png'
import right from '../assets/eye-right.png'

/** The logo's robot. Its eyes follow the pointer, and it blinks now and then. */
export default function Robot({ className = '', follow = true }) {
  const box = useRef(null), eyes = useRef(null)
  useEffect(() => {
    if (!follow || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const look = (e) => {
      const r = box.current.getBoundingClientRect()
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height * .47, d = Math.hypot(x, y) || 1
      const pull = Math.min(1, d / 260)
      eyes.current.style.transform = `translate(${(x / d) * pull * 7}%, ${(y / d) * pull * 11}%)`
    }
    addEventListener('pointermove', look, { passive: true })
    let t
    const blink = () => { eyes.current?.animate([{ scale: '1 1' }, { scale: '1 .08' }, { scale: '1 1' }], { duration: 170 }); t = setTimeout(blink, 2600 + Math.random() * 4200) }
    t = setTimeout(blink, 2200)
    return () => { removeEventListener('pointermove', look); clearTimeout(t) }
  }, [follow])
  // Eye boxes are cut from the 427 x 430 logo, so at rest it is exactly the original.
  return <span ref={box} aria-hidden="true" className={`relative block ${className}`} style={{ aspectRatio: '427 / 430' }}>
    <img src={face} alt="" className="absolute inset-0 w-full h-full" />
    <span ref={eyes} className="absolute transition-transform duration-150 ease-out" style={{ left: '24.12%', width: '46.6%', top: '34.88%', height: '25.12%' }}>
      <img src={left} alt="" className="absolute left-0 h-full" style={{ width: '30.15%' }} /><img src={right} alt="" className="absolute right-0 h-full" style={{ width: '29.65%' }} />
    </span>
  </span>
}
