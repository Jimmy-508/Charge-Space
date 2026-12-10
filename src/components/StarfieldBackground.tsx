import { useEffect, useRef } from 'react'
import type { ThemeMode } from '../types/chargeSpace'

interface StarfieldBackgroundProps {
  theme: ThemeMode
  ecoMode: boolean
}

export function StarfieldBackground({ theme, ecoMode }: StarfieldBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const count = theme === 'light' ? 36 : ecoMode ? 55 : 130
    const stars = Array.from({ length: count }, (_, i) => ({
      x: ((i * 7919) % 1000) / 1000,
      y: ((i * 6271) % 1000) / 1000,
      r: 0.6 + ((i * 31) % 10) * 0.14,
      phase: (i * 1.37) % (Math.PI * 2),
      speed: 0.35 + ((i * 19) % 10) * 0.09,
      tint: i % 7 === 0 ? 'gold' : i % 5 === 0 ? 'blue' : 'white',
    }))

    const onResize = () => {
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', onResize)

    const draw = (timeMs: number) => {
      const t = timeMs * 0.001
      ctx.clearRect(0, 0, width, height)
      for (const s of stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(t * s.speed + s.phase)
        if (theme === 'light') {
          ctx.fillStyle = `rgba(30, 64, 140, ${0.08 * twinkle})`
        } else if (s.tint === 'gold') {
          ctx.fillStyle = `rgba(255, 224, 148, ${0.42 * twinkle})`
        } else if (s.tint === 'blue') {
          ctx.fillStyle = `rgba(125, 211, 252, ${0.48 * twinkle})`
        } else {
          ctx.fillStyle = `rgba(226, 238, 255, ${0.52 * twinkle})`
        }
        ctx.beginPath()
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      if (!ecoMode) {
        rafId = requestAnimationFrame(draw)
      }
    }

    draw(0)
    if (!ecoMode) {
      rafId = requestAnimationFrame(draw)
    }

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
    }
  }, [theme, ecoMode])

  return <canvas ref={canvasRef} className="starfield-canvas" aria-hidden="true" />
}
