import { KeyRound, PartyPopper, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { InsightCard } from '../components/InsightCard'
import { useApp } from '../context'
import { buildSummaryPayload, requestSummary } from '../lib/llm'

/** Tiny, safe Markdown subset renderer (paragraphs, bullet lists, **bold**). No HTML injection. */
function renderMarkdown(md: string): ReactNode[] {
  const inline = (s: string, key: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong> : part,
    )
  const out: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (list.length) {
      const items = list
      out.push(
        <ul key={`ul-${out.length}`}>
          {items.map((li, i) => (
            <li key={i}>{inline(li, `li-${out.length}-${i}`)}</li>
          ))}
        </ul>,
      )
      list = []
    }
  }
  for (const raw of md.split('\n')) {
    const line = raw.trim()
    const bullet = line.match(/^(?:[-*•]|\d+\.)\s+(.*)$/)
    if (bullet) list.push(bullet[1])
    else {
      flush()
      if (line) out.push(<p key={`p-${out.length}`}>{inline(line.replace(/^#+\s*/, ''), `p-${out.length}`)}</p>)
    }
  }
  flush()
  return out
}

export function Insights() {
  const { state, t, insights, subscriptions, today } = useApp()
  const [summary, setSummary] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  const hasKey = Boolean(state.settings.llm.apiKey)

  const generate = async () => {
    abort.current?.abort()
    const ctrl = new AbortController()
    abort.current = ctrl
    setLoading(true)
    setError('')
    try {
      const payload = buildSummaryPayload(state, insights, subscriptions, today)
      setSummary(await requestSummary(state.settings.llm, payload, state.settings.lang, ctrl.signal))
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('ins.title')}</h1>
          <p>{t('ins.subtitle')}</p>
        </div>
      </div>

      {insights.length ? (
        <div className="insights-grid">
          {insights.map((ins, i) => (
            <InsightCard key={ins.id} insight={ins} index={i} />
          ))}
        </div>
      ) : (
        <div className="card empty">
          <PartyPopper size={36} />
          {t('ins.none')}
        </div>
      )}

      <section className="card ai-card" style={{ marginTop: 20 }} aria-busy={loading}>
        <div className="card-head" style={{ alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="var(--brand)" /> {t('ins.ai')}
            </h2>
            <p className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>
              {t('ins.aiSubtitle')}
            </p>
          </div>
          {hasKey ? (
            <button className="btn btn-primary" onClick={generate} disabled={loading}>
              {summary ? <RefreshCw size={16} /> : <Sparkles size={16} />} {summary ? t('ins.aiRegenerate') : t('ins.aiGenerate')}
            </button>
          ) : (
            <a className="btn" href="#/settings">
              <KeyRound size={16} /> {t('ins.aiSetup')}
            </a>
          )}
        </div>
        <div className="note">
          <ShieldCheck size={16} />
          <span>{t('ins.aiPrivacy')}</span>
        </div>
        {loading && (
          <div className="ai-output" aria-live="polite">
            <span className="muted">{t('ins.aiLoading')}</span>
            <div className="shimmer" style={{ width: '92%' }} />
            <div className="shimmer" style={{ width: '78%' }} />
            <div className="shimmer" style={{ width: '85%' }} />
          </div>
        )}
        {!loading && error && (
          <div className="ai-output" role="alert" style={{ color: 'var(--rose)' }}>
            {t('ins.aiError', { error })}
          </div>
        )}
        {!loading && summary && <div className="ai-output">{renderMarkdown(summary)}</div>}
      </section>
    </>
  )
}
