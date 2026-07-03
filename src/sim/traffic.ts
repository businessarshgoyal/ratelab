import type { TrafficConfig, TrafficMode } from './types'

const BURST_PERIOD_MS = 2400
const RAMP_PERIOD_MS = 6000

/** Instantaneous request rate (req/s) for a mode at a given sim time. */
function instantRate(mode: TrafficMode, base: number, now: number): number {
  switch (mode) {
    case 'steady':
    case 'poisson':
      return base
    case 'bursty': {
      // Sharp spikes of ~4x for a short slice of each period, quiet otherwise.
      const phase = (now % BURST_PERIOD_MS) / BURST_PERIOD_MS
      return phase < 0.18 ? base * 4.5 : base * 0.15
    }
    case 'ramp': {
      // Sawtooth: climbs from ~0 to 2x base, then drops.
      const phase = (now % RAMP_PERIOD_MS) / RAMP_PERIOD_MS
      return base * 2 * phase
    }
  }
}

/**
 * Produces request arrival counts per tick for a traffic pattern. Keeps a
 * fractional accumulator so low rates still emit correctly over time.
 */
export class TrafficGenerator {
  private acc = 0
  private cfg: TrafficConfig
  constructor(cfg: TrafficConfig) {
    this.cfg = cfg
  }

  update(cfg: TrafficConfig) {
    this.cfg = cfg
  }

  /** Number of requests that arrived during the last `dt` ms ending at `now`. */
  arrivals(now: number, dt: number): number {
    const rate = instantRate(this.cfg.mode, this.cfg.rate, now)
    const expected = (rate * dt) / 1000

    if (this.cfg.mode === 'poisson' || this.cfg.mode === 'bursty') {
      // Poisson-ish: sample each expected event with jitter for a spiky feel.
      let n = 0
      let remaining = expected
      while (remaining > 0) {
        if (remaining >= 1 || Math.random() < remaining) n++
        remaining -= 1
      }
      return n
    }

    this.acc += expected
    const n = Math.floor(this.acc)
    this.acc -= n
    return n
  }

  reset() {
    this.acc = 0
  }
}
