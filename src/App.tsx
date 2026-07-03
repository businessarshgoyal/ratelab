import { useEffect, useMemo, useRef, useState } from 'react'
import { Simulation } from './sim/engine'
import { ALGOS, type LimiterConfig, type TrafficMode } from './sim/types'
import Visualizer from './components/Visualizer'
import Controls from './components/Controls'
import SnippetPanel from './components/SnippetPanel'

const REPO_URL = 'https://github.com/businessarshgoyal/ratelab'

export default function App() {
  const [limit, setLimit] = useState(8)
  const [windowSec, setWindowSec] = useState(3)
  const [mode, setMode] = useState<TrafficMode>('bursty')
  const [rate, setRate] = useState(12)
  const [speed, setSpeed] = useState(1)
  const [running, setRunning] = useState(true)

  const cfg: LimiterConfig = useMemo(
    () => ({ limit, windowMs: windowSec * 1000 }),
    [limit, windowSec],
  )

  const simRef = useRef<Simulation>(
    new Simulation({ limit, windowMs: windowSec * 1000 }, { mode, rate }),
  )
  const controlRef = useRef({ running, speed })

  useEffect(() => {
    controlRef.current = { running, speed }
  }, [running, speed])

  useEffect(() => {
    simRef.current.setLimiterConfig(cfg)
  }, [cfg])

  useEffect(() => {
    simRef.current.setTraffic({ mode, rate })
  }, [mode, rate])

  return (
    <div className="mx-auto min-h-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      {/* Header */}
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-accent/20 text-lg shadow-glow">
            <span className="font-mono font-bold text-accent-soft">R</span>
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">
              Rate<span className="text-accent-soft">Lab</span>
            </h1>
            <p className="-mt-0.5 text-xs text-white/45">
              See how rate limiters actually behave — before you ship one.
            </p>
          </div>
        </div>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="pill border-white/10 bg-white/5 text-white/70 transition hover:bg-white/10"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
            <path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 005.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 014 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8 8 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
          Source
        </a>
      </header>

      {/* Main grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-4">
          <Visualizer simRef={simRef} controlRef={controlRef} />
          <SnippetPanel cfg={cfg} />
        </div>
        <div className="lg:sticky lg:top-6 lg:self-start">
          <Controls
            limit={limit}
            setLimit={setLimit}
            windowSec={windowSec}
            setWindowSec={setWindowSec}
            mode={mode}
            setMode={setMode}
            rate={rate}
            setRate={setRate}
            speed={speed}
            setSpeed={setSpeed}
            running={running}
            setRunning={setRunning}
            onFire={(n) => simRef.current.fire(n)}
            onReset={() => simRef.current.resetState()}
          />

          <div className="card mt-4 p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/40">
              How to read it
            </div>
            <ul className="space-y-2 text-xs text-white/60">
              <li className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#8a90b0]" /> Incoming request heading
                for the gate
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-good shadow-[0_0_8px_#34d99b]" />
                Allowed — passed the limiter
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-bad shadow-[0_0_8px_#ff5d73]" /> Rejected
                — over the limit (429)
              </li>
              <li className="flex items-center gap-2">
                <span className="inline-block h-3 w-0.5 bg-white/50" /> Dashed line = the decision
                gate
              </li>
            </ul>
            <p className="mt-3 border-t border-white/10 pt-3 text-[11px] leading-relaxed text-white/40">
              Each lane sees the <em>same</em> request stream, so differences are purely the
              algorithm. Counts read <span className="text-good">allowed</span> ·{' '}
              <span className="text-bad">rejected</span>.
            </p>
          </div>
        </div>
      </div>

      {/* Explainer cards */}
      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-white/40">
          The four algorithms
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ALGOS.map((a) => (
            <div key={a.id} className="card p-4">
              <div className="mb-2 flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: a.color, boxShadow: `0 0 10px ${a.color}` }}
                />
                <span className="text-sm font-semibold">{a.name}</span>
              </div>
              <p className="text-xs leading-relaxed text-white/55">{a.blurb}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-10 flex flex-col items-center gap-1 text-center text-xs text-white/35">
        <p>
          Tip: switch to <span className="text-white/60">Bursty</span> traffic and watch Fixed Window
          leak double at the window edge while Leaky Bucket stays perfectly smooth.
        </p>
        <p>
          Built with React + Canvas · fully client-side · deploys as a static site.
        </p>
      </footer>
    </div>
  )
}
