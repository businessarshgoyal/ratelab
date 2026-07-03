export type AlgoId = 'fixed' | 'sliding' | 'token' | 'leaky'

export interface AlgoMeta {
  id: AlgoId
  name: string
  short: string
  blurb: string
  color: string // hex used for the lane accent
}

export const ALGOS: AlgoMeta[] = [
  {
    id: 'fixed',
    name: 'Fixed Window',
    short: 'FIXED',
    blurb: 'Counts requests in fixed clock windows. Simple, but allows 2× bursts at window edges.',
    color: '#5b8cff',
  },
  {
    id: 'sliding',
    name: 'Sliding Window',
    short: 'SLIDE',
    blurb: 'Exact rolling window over the last W seconds. Smooth and precise, costs more memory.',
    color: '#34d99b',
  },
  {
    id: 'token',
    name: 'Token Bucket',
    short: 'TOKEN',
    blurb: 'Refills tokens steadily; spends one per request. Absorbs bursts up to bucket capacity.',
    color: '#a78bff',
  },
  {
    id: 'leaky',
    name: 'Leaky Bucket',
    short: 'LEAKY',
    blurb: 'Queues requests and drains at a constant rate. Perfectly smooth output, can add latency.',
    color: '#ffb454',
  },
]

/** Shared limiter configuration. `limit` requests are allowed per `windowMs`. */
export interface LimiterConfig {
  limit: number
  windowMs: number
}

export interface Decision {
  allowed: boolean
  /** 0..1 "fullness" used to render each lane's meter. */
  load: number
  /** Optional human label for the meter (e.g. "3/5" or "2.4 tok"). */
  meter: string
}

export interface Limiter {
  /** Advance internal state to time `now` (ms). Called every tick. */
  tick(now: number): void
  /** Evaluate a single request arriving at `now`. Mutates state. */
  admit(now: number): Decision
  reset(now: number): void
}

export type TrafficMode = 'steady' | 'poisson' | 'bursty' | 'ramp'

export interface TrafficConfig {
  mode: TrafficMode
  /** Base rate in requests per second. */
  rate: number
}
