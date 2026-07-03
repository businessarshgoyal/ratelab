import { ALGOS, type AlgoId } from './types'
import { GATE_P, type Simulation } from './engine'

const INDEX: Record<AlgoId, number> = { fixed: 0, sliding: 1, token: 2, leaky: 3 }
const GOOD = '#34d99b'
const BAD = '#ff5d73'
const NEUTRAL = '#8a90b0'

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return `rgba(${r},${g},${b},${a})`
}

export function draw(ctx: CanvasRenderingContext2D, w: number, h: number, sim: Simulation) {
  ctx.clearRect(0, 0, w, h)
  const laneH = h / 4
  const gateX = GATE_P * w

  // Lane backgrounds, gate, and the "denied" drop zone.
  for (let i = 0; i < 4; i++) {
    const yTop = i * laneH
    const a = ALGOS[i]
    // faint accent wash on the left "incoming" region
    const grad = ctx.createLinearGradient(0, 0, w, 0)
    grad.addColorStop(0, hexA(a.color, 0.06))
    grad.addColorStop(GATE_P, hexA(a.color, 0.02))
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, yTop, w, laneH)

    // lane divider
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, yTop)
      ctx.lineTo(w, yTop)
      ctx.stroke()
    }

    // gate line
    ctx.strokeStyle = hexA(a.color, 0.55)
    ctx.lineWidth = 2
    ctx.setLineDash([5, 6])
    ctx.beginPath()
    ctx.moveTo(gateX, yTop + 8)
    ctx.lineTo(gateX, yTop + laneH - 8)
    ctx.stroke()
    ctx.setLineDash([])
  }

  // Particles
  for (const p of sim.particles) {
    const i = INDEX[p.algo]
    const cy = i * laneH + laneH / 2
    const x = p.p * w
    const preGate = p.p <= GATE_P
    let y = cy + p.jitter * (laneH * 0.26)
    let alpha = 1
    let r = 4.6

    if (!preGate && !p.allowed) {
      // rejected: fall away and fade
      const t = p.age / 620
      y += t * t * (laneH * 0.55)
      alpha = 1 - t
      r = 4.6 - t * 2
    } else if (p.allowed && p.p > 1) {
      alpha = Math.max(0, 1 - (p.p - 1) / 0.08)
    }

    const color = preGate ? NEUTRAL : p.allowed ? GOOD : BAD
    ctx.globalAlpha = Math.max(0, alpha)
    ctx.shadowColor = color
    ctx.shadowBlur = preGate ? 4 : 12
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  ctx.shadowBlur = 0
}
