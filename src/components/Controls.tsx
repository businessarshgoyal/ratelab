import type { TrafficMode } from '../sim/types'

interface Props {
  limit: number
  setLimit: (n: number) => void
  windowSec: number
  setWindowSec: (n: number) => void
  mode: TrafficMode
  setMode: (m: TrafficMode) => void
  rate: number
  setRate: (n: number) => void
  speed: number
  setSpeed: (n: number) => void
  running: boolean
  setRunning: (b: boolean) => void
  onFire: (n: number) => void
  onReset: () => void
}

const MODES: { id: TrafficMode; label: string; hint: string }[] = [
  { id: 'steady', label: 'Steady', hint: 'Constant, evenly spaced requests' },
  { id: 'poisson', label: 'Random', hint: 'Poisson arrivals — realistic jitter' },
  { id: 'bursty', label: 'Bursty', hint: 'Sharp spikes then quiet periods' },
  { id: 'ramp', label: 'Ramp', hint: 'Traffic climbs then resets' },
]

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (n: number) => void
}) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-medium text-white/70">{label}</span>
        <span className="font-mono text-xs text-accent-soft">
          {value}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>
      <input
        type="range"
        className="w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

export default function Controls(p: Props) {
  const effRate = (p.limit / p.windowSec).toFixed(1)
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => p.setRunning(!p.running)}
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 active:scale-95"
        >
          {p.running ? '❚❚ Pause' : '▶ Play'}
        </button>
        <button
          onClick={() => p.onFire(1)}
          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium transition hover:bg-white/10 active:scale-95"
        >
          Fire 1
        </button>
        <button
          onClick={() => p.onFire(20)}
          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium transition hover:bg-white/10 active:scale-95"
        >
          Burst ×20
        </button>
        <button
          onClick={p.onReset}
          className="ml-auto rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/70 transition hover:bg-white/10 active:scale-95"
        >
          ↺ Reset
        </button>
      </div>

      <div className="my-4 h-px bg-white/10" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Slider label="Limit" value={p.limit} min={1} max={50} unit="req" onChange={p.setLimit} />
        <Slider
          label="Window"
          value={p.windowSec}
          min={1}
          max={10}
          step={0.5}
          unit="s"
          onChange={p.setWindowSec}
        />
      </div>
      <p className="mt-2 text-xs text-white/45">
        Effective allowance ≈ <span className="font-mono text-white/70">{effRate} req/s</span> per
        client — every algorithm is tuned to this same target so you can compare fairly.
      </p>

      <div className="my-4 h-px bg-white/10" />

      <div className="mb-2 text-xs font-medium text-white/70">Traffic pattern</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MODES.map((m) => (
          <button
            key={m.id}
            title={m.hint}
            onClick={() => p.setMode(m.id)}
            className={`rounded-xl border px-2 py-2 text-xs font-medium transition ${
              p.mode === m.id
                ? 'border-accent/60 bg-accent/15 text-white'
                : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Slider
          label="Incoming rate"
          value={p.rate}
          min={1}
          max={60}
          unit="req/s"
          onChange={p.setRate}
        />
        <Slider
          label="Sim speed"
          value={p.speed}
          min={0.25}
          max={3}
          step={0.25}
          unit="×"
          onChange={p.setSpeed}
        />
      </div>
    </div>
  )
}
