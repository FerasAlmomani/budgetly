import { AlertTriangle, CalendarClock, Repeat, TrendingUp } from 'lucide-react'
import { CategoryAvatar, Segmented } from '../components/ui'
import { useApp } from '../context'
import { sum } from '../lib/analytics'
import { formatDate } from '../lib/format'
import { isCancelCandidate } from '../lib/subscriptions'
import type { SubscriptionUsage } from '../types'

export function Subscriptions() {
  const { state, t, money, subscriptions, update } = useApp()
  const lang = state.settings.lang
  const active = subscriptions.filter((s) => s.active)
  const monthly = sum(active.map((s) => s.monthlyCost))
  const candidates = subscriptions.filter(isCancelCandidate)
  const savings = sum(candidates.map((s) => s.annualCost))

  const setUsage = (key: string, v: SubscriptionUsage) =>
    update((s) => ({ ...s, subscriptionUsage: { ...s.subscriptionUsage, [key]: v } }))

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('sub.title')}</h1>
          <p>{t('sub.subtitle')}</p>
        </div>
      </div>

      <div className="stat-row">
        <div className="card kpi stat">
          <span className="kpi-label">
            <span className="kpi-icon">
              <Repeat size={16} />
            </span>
            {t('sub.monthly')}
          </span>
          <span className="kpi-value num">{money(monthly)}</span>
          <span className="kpi-sub">{active.length} × {t('sub.cadence.monthly').toLowerCase()}</span>
        </div>
        <div className="card kpi stat">
          <span className="kpi-label">
            <span className="kpi-icon" style={{ background: 'var(--sky-soft)', color: 'var(--sky)' }}>
              <CalendarClock size={16} />
            </span>
            {t('sub.annual')}
          </span>
          <span className="kpi-value num">{money(monthly * 12)}</span>
          <span className="kpi-sub">≈ {money(monthly / 30, { compact: true })}{t('dash.perDay')}</span>
        </div>
        <div className="card kpi stat">
          <span className="kpi-label">
            <span className="kpi-icon" style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}>
              <AlertTriangle size={16} />
            </span>
            {t('sub.savings')}
          </span>
          <span className="kpi-value num" style={{ color: candidates.length ? 'var(--amber)' : undefined }}>
            {money(savings)}
            <small className="muted" style={{ fontSize: 13 }}>
              {t('common.perYear')}
            </small>
          </span>
          <span className="kpi-sub">{t('sub.savingsHint', { n: candidates.length })}</span>
        </div>
      </div>

      {subscriptions.length === 0 ? (
        <div className="card empty">
          <Repeat size={36} />
          {t('sub.empty')}
        </div>
      ) : (
        <div className="sub-grid">
          {subscriptions.map((s, i) => {
            const candidate = isCancelCandidate(s)
            return (
              <article
                key={s.key}
                className={`card sub-card ${candidate ? 'candidate' : ''} ${s.active ? '' : 'inactive'}`}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className="sub-top">
                  <CategoryAvatar category={s.category} size={44} />
                  <div style={{ minWidth: 0 }}>
                    <h3 className="row-title" style={{ fontSize: 15.5 }}>
                      {s.merchant}
                    </h3>
                    <span className="row-sub">
                      {t(`sub.cadence.${s.cadence}`)} · {t(`cat.${s.category}`)}
                    </span>
                  </div>
                  <div className="sub-price">
                    <strong className="num">{money(s.amount)}</strong>
                    <span className="num">
                      {money(s.annualCost, { compact: true })}
                      {t('common.perYear')}
                    </span>
                  </div>
                </div>

                {(candidate || s.flags.length > 0 || !s.active) && (
                  <div className="flags">
                    {candidate && <span className="badge badge-amber">{t('sub.candidate')}</span>}
                    {s.flags.includes('duplicate') && <span className="badge badge-rose">{t('sub.flag.duplicate', { name: s.duplicateOf ?? '' })}</span>}
                    {s.flags.includes('unused') && <span className="badge badge-rose">{t('sub.flag.unused')}</span>}
                    {s.flags.includes('price_increase') && (
                      <span className="badge badge-sky">
                        <TrendingUp size={12} /> {t('sub.flag.price_increase')}{' '}
                        <span className="num">
                          {money(s.previousAmount ?? 0, { compact: true })} → {money(s.amount, { compact: true })}
                        </span>
                      </span>
                    )}
                    {!s.active && <span className="badge">{t('sub.inactive')}</span>}
                  </div>
                )}

                <div className="sub-foot">
                  <span>
                    {s.active ? t('sub.next', { date: formatDate(s.nextRenewal, lang) }) : t('sub.inactiveHint', { date: formatDate(s.lastCharge, lang) })}
                    <br />
                    {t('sub.charges', { n: s.chargeCount, date: formatDate(s.firstCharge, lang, { month: 'short', year: 'numeric' }) })}
                  </span>
                  {s.active && (
                    <Segmented
                      label={`${t('sub.usage')} ${s.merchant}`}
                      value={state.subscriptionUsage[s.key] ?? 'often'}
                      onChange={(v) => setUsage(s.key, v)}
                      options={[
                        { value: 'often', label: t('sub.often') },
                        { value: 'rarely', label: t('sub.rarely') },
                      ]}
                    />
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
