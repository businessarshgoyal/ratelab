import { useState } from 'react'
import { ALGOS, type AlgoId, type LimiterConfig } from '../sim/types'
import { LANGS, snippet, type Lang } from '../sim/snippets'

export default function SnippetPanel({ cfg }: { cfg: LimiterConfig }) {
  const [algo, setAlgo] = useState<AlgoId>('token')
  const [lang, setLang] = useState<Lang>('node')
  const [copied, setCopied] = useState(false)

  const code = snippet(lang, algo, cfg)
  const meta = ALGOS.find((a) => a.id === algo)!

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 p-3">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-white/40">
          Ship it
        </span>
        {ALGOS.map((a) => (
          <button
            key={a.id}
            onClick={() => setAlgo(a.id)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              algo === a.id ? 'text-white' : 'text-white/50 hover:text-white/80'
            }`}
            style={algo === a.id ? { background: `${a.color}22`, color: a.color } : undefined}
          >
            {a.name}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 px-3 pt-3">
        <div className="flex flex-wrap gap-1.5">
          {LANGS.map((l) => (
            <button
              key={l.id}
              onClick={() => setLang(l.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                lang === l.id
                  ? 'border-accent/50 bg-accent/15 text-white'
                  : 'border-white/10 bg-white/5 text-white/55 hover:bg-white/10'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <button
          onClick={copy}
          className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium transition hover:bg-white/10 active:scale-95"
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>

      <p className="px-3 pt-2 text-xs text-white/45">{meta.blurb}</p>

      <pre className="mt-2 max-h-[320px] overflow-auto px-4 pb-4 text-[12.5px] leading-relaxed">
        <code className="font-mono text-white/85">{code}</code>
      </pre>
    </div>
  )
}
