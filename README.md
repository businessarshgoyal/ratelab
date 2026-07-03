# RateLab

**An interactive playground for rate-limiting algorithms.** Fire realistic traffic
at four limiters side-by-side, watch every accept/reject decision animate in real
time, and copy production-ready implementations.

🔗 **Live:** https://businessarshgoyal.github.io/ratelab/

![RateLab screenshot](docs/screenshot.png)

## Why

Every backend engineer eventually adds a rate limiter — and then guesses at the
algorithm and the numbers. "Fixed window" vs "token bucket" vs "leaky bucket" are
easy to describe but hard to *feel*. RateLab makes the trade-offs visible: point
the same traffic stream at all four algorithms and literally watch where they
differ.

Switch to **Bursty** traffic and you can see Fixed Window leak nearly double at the
window edge, while Leaky Bucket stays perfectly smooth and Token Bucket absorbs the
spike up to its capacity.

## Algorithms

| Algorithm | Behavior |
| --- | --- |
| **Fixed Window** | Counts requests per clock-aligned window. Cheap, but allows up to 2× bursts across a boundary. |
| **Sliding Window** | Exact rolling window over the last *W* seconds. Smooth and precise, more memory. |
| **Token Bucket** | Refills tokens steadily; each request spends one. Absorbs bursts up to capacity. |
| **Leaky Bucket** | Queue that drains at a constant rate. Perfectly smooth output, can add latency. |

Every algorithm is tuned to the same effective rate (`limit / window`) so the
comparison is apples-to-apples.

## Ship it

The **Ship it** panel generates copy-paste implementations for each algorithm in
**Node.js, Python, Redis (Lua), and nginx**, parameterised with your current
limit/window.

## Tech

- React 19 + TypeScript
- Canvas 2D particle simulation (framework-agnostic engine in `src/sim/`)
- Tailwind CSS
- Vite — fully client-side, deploys as a static site to GitHub Pages

## Develop

```bash
npm install
npm run dev      # local dev server
npm run lint     # oxlint
npm run build    # typecheck + production build
```

## Deploy

Pushing to `main` triggers `.github/workflows/deploy.yml`, which builds and
publishes to GitHub Pages. Enable Pages → Source: **GitHub Actions** in the repo
settings.

## License

MIT
