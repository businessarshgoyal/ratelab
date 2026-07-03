import type { AlgoId, LimiterConfig } from './types'

export type Lang = 'node' | 'python' | 'redis' | 'nginx'

export const LANGS: { id: Lang; label: string }[] = [
  { id: 'node', label: 'Node.js' },
  { id: 'python', label: 'Python' },
  { id: 'redis', label: 'Redis (Lua)' },
  { id: 'nginx', label: 'nginx' },
]

const sec = (ms: number) => +(ms / 1000).toFixed(2)

function nginx(id: AlgoId, c: LimiterConfig): string {
  const rps = (c.limit / (c.windowMs / 1000)).toFixed(2)
  if (id === 'leaky') {
    return `# nginx models a classic leaky bucket via limit_req.
# rate = drain rate, burst = queue depth.
limit_req_zone $binary_remote_addr zone=api:10m rate=${rps}r/s;

server {
  location /api/ {
    # 'burst' is the leaky-bucket queue; drop 'nodelay' to smooth output.
    limit_req zone=api burst=${c.limit};
    proxy_pass http://backend;
  }
}`
  }
  return `# nginx's limit_req is a leaky bucket. To approximate this
# ${id} limiter, allow a burst equal to the limit with nodelay.
limit_req_zone $binary_remote_addr zone=api:10m rate=${rps}r/s;

server {
  location /api/ {
    limit_req zone=api burst=${c.limit} nodelay;
    proxy_pass http://backend;
  }
}`
}

function node(id: AlgoId, c: LimiterConfig): string {
  switch (id) {
    case 'fixed':
      return `// Fixed window counter (in-memory; swap Map for Redis in prod)
const LIMIT = ${c.limit};
const WINDOW_MS = ${c.windowMs};
const buckets = new Map(); // key -> { count, windowStart }

function allow(key) {
  const now = Date.now();
  const start = Math.floor(now / WINDOW_MS) * WINDOW_MS;
  const b = buckets.get(key);
  if (!b || b.windowStart !== start) {
    buckets.set(key, { count: 1, windowStart: start });
    return true;
  }
  if (b.count < LIMIT) { b.count++; return true; }
  return false;
}`
    case 'sliding':
      return `// Sliding window log (exact; O(limit) memory per key)
const LIMIT = ${c.limit};
const WINDOW_MS = ${c.windowMs};
const logs = new Map(); // key -> number[]

function allow(key) {
  const now = Date.now();
  const cutoff = now - WINDOW_MS;
  const log = (logs.get(key) ?? []).filter((t) => t > cutoff);
  logs.set(key, log);
  if (log.length < LIMIT) { log.push(now); return true; }
  return false;
}`
    case 'token':
      return `// Token bucket: refills ${c.limit} tokens every ${sec(c.windowMs)}s
const CAPACITY = ${c.limit};
const REFILL_PER_MS = ${(c.limit / c.windowMs).toPrecision(4)};
const buckets = new Map(); // key -> { tokens, last }

function allow(key) {
  const now = Date.now();
  const b = buckets.get(key) ?? { tokens: CAPACITY, last: now };
  b.tokens = Math.min(CAPACITY, b.tokens + (now - b.last) * REFILL_PER_MS);
  b.last = now;
  const ok = b.tokens >= 1;
  if (ok) b.tokens -= 1;
  buckets.set(key, b);
  return ok;
}`
    case 'leaky':
      return `// Leaky bucket: drains ${c.limit} req every ${sec(c.windowMs)}s
const CAPACITY = ${c.limit};
const LEAK_PER_MS = ${(c.limit / c.windowMs).toPrecision(4)};
const buckets = new Map(); // key -> { level, last }

function allow(key) {
  const now = Date.now();
  const b = buckets.get(key) ?? { level: 0, last: now };
  b.level = Math.max(0, b.level - (now - b.last) * LEAK_PER_MS);
  b.last = now;
  const ok = b.level + 1 <= CAPACITY;
  if (ok) b.level += 1;
  buckets.set(key, b);
  return ok;
}`
  }
}

function python(id: AlgoId, c: LimiterConfig): string {
  switch (id) {
    case 'fixed':
      return `# Fixed window counter
import time
LIMIT, WINDOW = ${c.limit}, ${sec(c.windowMs)}
_buckets = {}

def allow(key):
    now = time.time()
    start = now - (now % WINDOW)
    count, w = _buckets.get(key, (0, start))
    if w != start:
        _buckets[key] = (1, start)
        return True
    if count < LIMIT:
        _buckets[key] = (count + 1, w)
        return True
    return False`
    case 'sliding':
      return `# Sliding window log
import time
from collections import deque
LIMIT, WINDOW = ${c.limit}, ${sec(c.windowMs)}
_logs = {}

def allow(key):
    now = time.time()
    q = _logs.setdefault(key, deque())
    while q and q[0] <= now - WINDOW:
        q.popleft()
    if len(q) < LIMIT:
        q.append(now)
        return True
    return False`
    case 'token':
      return `# Token bucket
import time
CAPACITY = ${c.limit}
REFILL = ${(c.limit / (c.windowMs / 1000)).toPrecision(4)}  # tokens/sec
_buckets = {}

def allow(key):
    now = time.time()
    tokens, last = _buckets.get(key, (CAPACITY, now))
    tokens = min(CAPACITY, tokens + (now - last) * REFILL)
    ok = tokens >= 1
    if ok:
        tokens -= 1
    _buckets[key] = (tokens, now)
    return ok`
    case 'leaky':
      return `# Leaky bucket
import time
CAPACITY = ${c.limit}
LEAK = ${(c.limit / (c.windowMs / 1000)).toPrecision(4)}  # req/sec
_buckets = {}

def allow(key):
    now = time.time()
    level, last = _buckets.get(key, (0.0, now))
    level = max(0.0, level - (now - last) * LEAK)
    ok = level + 1 <= CAPACITY
    if ok:
        level += 1
    _buckets[key] = (level, now)
    return ok`
  }
}

function redis(id: AlgoId, c: LimiterConfig): string {
  switch (id) {
    case 'fixed':
      return `-- Fixed window (atomic via INCR + EXPIRE)
-- KEYS[1] = "rl:" .. user_id .. ":" .. window_index
local n = redis.call('INCR', KEYS[1])
if n == 1 then
  redis.call('PEXPIRE', KEYS[1], ${c.windowMs})
end
return n <= ${c.limit} and 1 or 0`
    case 'sliding':
      return `-- Sliding window via sorted set of request timestamps
-- KEYS[1] = "rl:" .. user_id ; ARGV[1] = now_ms
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, now - ${c.windowMs})
if redis.call('ZCARD', KEYS[1]) < ${c.limit} then
  redis.call('ZADD', KEYS[1], now, now)
  redis.call('PEXPIRE', KEYS[1], ${c.windowMs})
  return 1
end
return 0`
    case 'token':
      return `-- Token bucket (state in a hash) ; ARGV[1] = now_ms
local cap, refill = ${c.limit}, ${(c.limit / c.windowMs).toPrecision(4)} -- tokens/ms
local now = tonumber(ARGV[1])
local s = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(s[1]) or cap
local ts = tonumber(s[2]) or now
tokens = math.min(cap, tokens + (now - ts) * refill)
local ok = tokens >= 1
if ok then tokens = tokens - 1 end
redis.call('HMSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], ${c.windowMs * 2})
return ok and 1 or 0`
    case 'leaky':
      return `-- Leaky bucket (state in a hash) ; ARGV[1] = now_ms
local cap, leak = ${c.limit}, ${(c.limit / c.windowMs).toPrecision(4)} -- req/ms
local now = tonumber(ARGV[1])
local s = redis.call('HMGET', KEYS[1], 'level', 'ts')
local level = tonumber(s[1]) or 0
local ts = tonumber(s[2]) or now
level = math.max(0, level - (now - ts) * leak)
local ok = level + 1 <= cap
if ok then level = level + 1 end
redis.call('HMSET', KEYS[1], 'level', level, 'ts', now)
redis.call('PEXPIRE', KEYS[1], ${c.windowMs * 2})
return ok and 1 or 0`
  }
}

export function snippet(lang: Lang, id: AlgoId, cfg: LimiterConfig): string {
  switch (lang) {
    case 'node':
      return node(id, cfg)
    case 'python':
      return python(id, cfg)
    case 'redis':
      return redis(id, cfg)
    case 'nginx':
      return nginx(id, cfg)
  }
}
