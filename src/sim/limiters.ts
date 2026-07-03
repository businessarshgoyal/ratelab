import type { AlgoId, Decision, Limiter, LimiterConfig } from './types'

/**
 * Fixed Window counter. Resets the count at the start of each clock-aligned
 * window. Cheap, but permits up to 2x `limit` across a window boundary.
 */
class FixedWindow implements Limiter {
  private count = 0
  private windowStart = 0
  private cfg: LimiterConfig
  constructor(cfg: LimiterConfig) {
    this.cfg = cfg
  }

  tick(now: number) {
    if (now - this.windowStart >= this.cfg.windowMs) {
      this.windowStart = Math.floor(now / this.cfg.windowMs) * this.cfg.windowMs
      this.count = 0
    }
  }

  admit(now: number): Decision {
    this.tick(now)
    const allowed = this.count < this.cfg.limit
    if (allowed) this.count++
    return {
      allowed,
      load: Math.min(1, this.count / this.cfg.limit),
      meter: `${this.count}/${this.cfg.limit}`,
    }
  }

  reset(now: number) {
    this.count = 0
    this.windowStart = Math.floor(now / this.cfg.windowMs) * this.cfg.windowMs
  }
}

/**
 * Sliding Window Log. Keeps timestamps of accepted requests and drops any
 * older than one window. Exact but O(limit) memory per key.
 */
class SlidingWindow implements Limiter {
  private log: number[] = []
  private cfg: LimiterConfig
  constructor(cfg: LimiterConfig) {
    this.cfg = cfg
  }

  tick(now: number) {
    const cutoff = now - this.cfg.windowMs
    while (this.log.length && this.log[0] <= cutoff) this.log.shift()
  }

  admit(now: number): Decision {
    this.tick(now)
    const allowed = this.log.length < this.cfg.limit
    if (allowed) this.log.push(now)
    return {
      allowed,
      load: Math.min(1, this.log.length / this.cfg.limit),
      meter: `${this.log.length}/${this.cfg.limit}`,
    }
  }

  reset() {
    this.log = []
  }
}

/**
 * Token Bucket. Refills `limit` tokens over `windowMs`; each request spends
 * one token. Allows short bursts up to the bucket capacity.
 */
class TokenBucket implements Limiter {
  private tokens: number
  private last: number
  private readonly ratePerMs: number
  private cfg: LimiterConfig
  constructor(cfg: LimiterConfig) {
    this.cfg = cfg
    this.tokens = cfg.limit
    this.last = 0
    this.ratePerMs = cfg.limit / cfg.windowMs
  }

  tick(now: number) {
    const dt = now - this.last
    if (dt > 0) {
      this.tokens = Math.min(this.cfg.limit, this.tokens + dt * this.ratePerMs)
      this.last = now
    }
  }

  admit(now: number): Decision {
    this.tick(now)
    const allowed = this.tokens >= 1
    if (allowed) this.tokens -= 1
    return {
      allowed,
      load: 1 - Math.min(1, this.tokens / this.cfg.limit),
      meter: `${this.tokens.toFixed(1)} tok`,
    }
  }

  reset(now: number) {
    this.tokens = this.cfg.limit
    this.last = now
  }
}

/**
 * Leaky Bucket (as a queue). Requests join a fixed-size queue that drains at a
 * constant rate. Full queue => reject. Smooths output but adds queueing delay.
 */
class LeakyBucket implements Limiter {
  private level = 0
  private last = 0
  private readonly leakPerMs: number
  private cfg: LimiterConfig
  constructor(cfg: LimiterConfig) {
    this.cfg = cfg
    this.leakPerMs = cfg.limit / cfg.windowMs
  }

  tick(now: number) {
    const dt = now - this.last
    if (dt > 0) {
      this.level = Math.max(0, this.level - dt * this.leakPerMs)
      this.last = now
    }
  }

  admit(now: number): Decision {
    this.tick(now)
    const allowed = this.level + 1 <= this.cfg.limit
    if (allowed) this.level += 1
    return {
      allowed,
      load: Math.min(1, this.level / this.cfg.limit),
      meter: `${this.level.toFixed(1)}/${this.cfg.limit}`,
    }
  }

  reset(now: number) {
    this.level = 0
    this.last = now
  }
}

export function createLimiter(id: AlgoId, cfg: LimiterConfig): Limiter {
  switch (id) {
    case 'fixed':
      return new FixedWindow(cfg)
    case 'sliding':
      return new SlidingWindow(cfg)
    case 'token':
      return new TokenBucket(cfg)
    case 'leaky':
      return new LeakyBucket(cfg)
  }
}
