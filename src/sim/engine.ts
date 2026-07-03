import { ALGOS, type AlgoId, type LimiterConfig, type TrafficConfig } from './types'
import { createLimiter } from './limiters'
import type { Limiter } from './types'
import { TrafficGenerator } from './traffic'

export interface Particle {
  algo: AlgoId
  p: number // progress 0..1 along the lane
  allowed: boolean
  jitter: number // -1..1 vertical offset within lane band
  age: number // ms since decided (for rejected fall/fade)
}

export interface AlgoStats {
  allowed: number
  rejected: number
  throughput: number // EMA of allowed requests/sec
}

export const GATE_P = 0.44
const TRAVEL_MS = 1700 // time to cross a lane at speed 1x

export class Simulation {
  limiters: Record<AlgoId, Limiter>
  stats: Record<AlgoId, AlgoStats>
  meters: Record<AlgoId, { load: number; meter: string }>
  particles: Particle[] = []
  time = 0
  private traffic: TrafficGenerator
  private allowedInSec: Record<AlgoId, number>
  private secAccum = 0

  constructor(cfg: LimiterConfig, traffic: TrafficConfig) {
    this.limiters = {} as Record<AlgoId, Limiter>
    this.stats = {} as Record<AlgoId, AlgoStats>
    this.meters = {} as Record<AlgoId, { load: number; meter: string }>
    this.allowedInSec = {} as Record<AlgoId, number>
    for (const a of ALGOS) {
      this.limiters[a.id] = createLimiter(a.id, cfg)
      this.stats[a.id] = { allowed: 0, rejected: 0, throughput: 0 }
      this.meters[a.id] = { load: 0, meter: '' }
      this.allowedInSec[a.id] = 0
    }
    this.traffic = new TrafficGenerator(traffic)
  }

  setLimiterConfig(cfg: LimiterConfig) {
    for (const a of ALGOS) this.limiters[a.id] = createLimiter(a.id, cfg)
    this.resetState(false)
  }

  setTraffic(t: TrafficConfig) {
    this.traffic.update(t)
  }

  resetState(clearTime = true) {
    if (clearTime) this.time = 0
    this.particles = []
    this.secAccum = 0
    for (const a of ALGOS) {
      this.limiters[a.id].reset(this.time)
      this.stats[a.id] = { allowed: 0, rejected: 0, throughput: 0 }
      this.meters[a.id] = { load: 0, meter: '' }
      this.allowedInSec[a.id] = 0
    }
    this.traffic.reset()
  }

  /** Inject a manual burst of `n` simultaneous requests. */
  fire(n: number) {
    for (let i = 0; i < n; i++) this.spawnRequest()
  }

  private spawnRequest() {
    for (const a of ALGOS) {
      const d = this.limiters[a.id].admit(this.time)
      this.meters[a.id] = { load: d.load, meter: d.meter }
      if (d.allowed) {
        this.stats[a.id].allowed++
        this.allowedInSec[a.id]++
      } else {
        this.stats[a.id].rejected++
      }
      this.particles.push({
        algo: a.id,
        p: 0,
        allowed: d.allowed,
        jitter: Math.random() * 2 - 1,
        age: 0,
      })
    }
  }

  /** Advance the simulation by `dt` ms (already scaled by speed). */
  step(dt: number) {
    if (dt <= 0) return
    this.time += dt

    // Keep meters live (token refill / leak) even without new requests.
    for (const a of ALGOS) {
      this.limiters[a.id].tick(this.time)
    }

    // Auto traffic
    const n = this.traffic.arrivals(this.time, dt)
    for (let i = 0; i < n; i++) this.spawnRequest()

    // Advance particles
    const dp = dt / TRAVEL_MS
    const alive: Particle[] = []
    for (const part of this.particles) {
      part.p += dp
      if (part.p > GATE_P) part.age += dt
      // Rejected particles die shortly after the gate; accepted die at the end.
      if (part.allowed) {
        if (part.p < 1.08) alive.push(part)
      } else {
        if (part.age < 620) alive.push(part)
      }
    }
    this.particles = alive

    // Throughput EMA once per simulated second
    this.secAccum += dt
    if (this.secAccum >= 1000) {
      const secs = this.secAccum / 1000
      for (const a of ALGOS) {
        const inst = this.allowedInSec[a.id] / secs
        this.stats[a.id].throughput = this.stats[a.id].throughput * 0.6 + inst * 0.4
        this.allowedInSec[a.id] = 0
      }
      this.secAccum = 0
    }
  }
}
