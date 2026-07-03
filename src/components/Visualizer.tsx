import { useEffect, useRef, useState } from 'react'
import { ALGOS } from '../sim/types'
import { Simulation } from '../sim/engine'
import { draw } from '../sim/render'

interface Props {
  simRef: React.MutableRefObject<Simulation>
  controlRef: React.MutableRefObject<{ running: boolean; speed: number }>
}

export default function Visualizer({ simRef, controlRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [, setTick] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current!
    const wrap = wrapRef.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let last = performance.now()
    let lastTick = 0
    let w = 0
    let h = 0

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const rect = wrap.getBoundingClientRect()
      w = rect.width
      h = rect.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const loop = (now: number) => {
      let dt = now - last
      last = now
      if (dt > 100) dt = 100 // avoid huge jumps on tab refocus
      const { running, speed } = controlRef.current
      if (running) simRef.current.step(dt * speed)
      draw(ctx, w, h, simRef.current)
      if (now - lastTick > 60) {
        lastTick = now
        setTick((t) => (t + 1) % 1_000_000)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [simRef, controlRef])

  const sim = simRef.current

  return (
    <div className="relative">
      <div
        ref={wrapRef}
        className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-white/10 bg-ink-950/60 sm:h-[460px]"
      >
        <canvas ref={canvasRef} className="absolute inset-0" />
        {/* Lane overlay: 4 equal rows aligned with the canvas lanes */}
        <div className="pointer-events-none absolute inset-0 grid grid-rows-4">
          {ALGOS.map((a) => {
            const m = sim.meters[a.id]
            const s = sim.stats[a.id]
            const total = s.allowed + s.rejected
            const acceptPct = total ? Math.round((s.allowed / total) * 100) : 100
            return (
              <div key={a.id} className="relative flex items-center justify-between px-3 sm:px-4">
                <div className="flex items-center gap-3 rounded-lg bg-ink-950/55 px-2 py-1 backdrop-blur-[2px]">
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: a.color, boxShadow: `0 0 10px ${a.color}` }}
                      />
                      <span className="text-sm font-semibold tracking-tight">{a.name}</span>
                    </div>
                    {/* load meter */}
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10 sm:w-32">
                        <div
                          className="h-full rounded-full transition-[width] duration-100"
                          style={{
                            width: `${Math.round(m.load * 100)}%`,
                            background: m.load > 0.85 ? '#ff5d73' : a.color,
                          }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-white/50">{m.meter}</span>
                    </div>
                  </div>
                </div>
                <div className="rounded-lg bg-ink-950/55 px-2 py-1 text-right backdrop-blur-[2px]">
                  <div className="font-mono text-xs">
                    <span className="text-good">{s.allowed}</span>
                    <span className="text-white/30"> · </span>
                    <span className="text-bad">{s.rejected}</span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/45">
                    {acceptPct}% pass · {s.throughput.toFixed(1)}/s
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        {/* legend at gate */}
        <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2">
          <span className="pill border-white/10 bg-ink-900/80 text-[10px] text-white/50">
            decision gate
          </span>
        </div>
      </div>
    </div>
  )
}
