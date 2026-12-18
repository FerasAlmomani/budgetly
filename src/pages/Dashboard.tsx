import { CalendarDays, PiggyBank, ShoppingCart, Wallet, Inbox } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { InsightCard } from '../components/InsightCard'
import { CategoryAvatar, Progress } from '../components/ui'
import { useApp } from '../context'
import { balance, byCategory, inMonth, incomeInMonth, lastMonths, spendInMonth, totalBudget, budgetTone } from '../lib/analytics'
import { openTransaction } from '../lib/bus'
import { daysBetween, formatDate, monthKey, monthLabel, parseISODate, toISODate } from '../lib/format'
import type { CategoryId } from '../types'

// Chart.js is the heaviest dependency, so the charts load in a separate chunk
// after the dashboard shell has painted. Placeholders reserve the same height.
const TrendChart = lazy(() => import('../components/Charts').then((m) => ({ default: m.TrendChart })))
const CategoryDonut = lazy(() => import('../components/Charts').then((m) => ({ default: m.CategoryDonut })))

export function Dashboard() {
  const { state, t, money, insights, subscriptions, today } = useApp()
  const lang = state.settings.lang
  const thisKey = monthKey(today)

  const spent = spendInMonth(state.transactions, thisKey)
  const budget = totalBudget(state)
  const bal = balance(state)
  const safe = insights.find((i) => i.kind === 'safe_to_spend')
  const goal = state.goals.find((g) => g.saved < g.target) ?? state.goals[0]

  const cats = (Object.entries(byCategory(inMonth(state.transactions, thisKey))) as [CategoryId, number][]).sort((a, b) => b[1] - a[1])

  const keys = lastMonths(today, 6)
  const trend = {
    labels: keys.map((k) => monthLabel(k, lang)),
    spend: keys.map((k) => spendInMonth(state.transactions, k)),
    income: keys.map((k) => incomeInMonth(state.transactions, k)),
  }

  const todayIso = toISODate(today)
  const horizon = toISODate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30))
  const upcoming = subscriptions
    .filter((s) => s.active && s.nextRenewal >= todayIso && s.nextRenewal <= horizon)
    .sort((a, b) => a.nextRenewal.localeCompare(b.nextRenewal))
    .slice(0, 6)

  const recent = state.transactions.slice(0, 6)
  const firstName = state.profile.name.split(' ')[0]
  const dueLabel = (iso: string) => {
    const d = daysBetween(today, parseISODate(iso))
    return d <= 0 ? t('dash.dueToday') : d === 1 ? t('dash.dueTomorrow') : t('dash.in', { n: d })
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{firstName ? t('dash.greeting', { name: firstName }) : t('nav.dashboard')} 👋</h1>
          <p>
            {t('dash.subtitle')} · {formatDate(toISODate(today), lang, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
      </div>

      <section className="kpis" aria-label="Summary">
        <div className="card kpi kpi-hero">
          <span className="kpi-label">
            <span className="kpi-icon">
              <Wallet size={16} />
            </span>
            {t('dash.balance')}
          </span>
          <span className="kpi-value num">{money(bal)}</span>
          <span className="kpi-sub">
            {state.profile.university ? `${state.profile.university} · ` : ''}
            {t('dash.balanceHint')}
          </span>
        </div>

        <div className="card kpi">
          <span className="kpi-label">
            <span className="kpi-icon" style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}>
              <ShoppingCart size={16} />
            </span>
            {t('dash.spent')}
          </span>
          <span className="kpi-value num">{money(spent)}</span>
          <Progress value={spent} max={budget} tone={budgetTone(spent, budget)} label={t('dash.spent')} />
          <span className="kpi-sub">{t('dash.ofBudget', { budget: money(budget, { compact: true }) })}</span>
        </div>

        <div className="card kpi">
          <span className="kpi-label">
            <span className="kpi-icon" style={{ background: 'var(--mint-soft)', color: 'var(--mint)' }}>
              <CalendarDays size={16} />
            </span>
            {t('dash.safe')}
          </span>
          <span className="kpi-value">
            <span className="num">{money(Number(safe?.params.perDay ?? 0))}</span>
            <small className="muted" style={{ fontSize: 13, fontWeight: 600 }}>
              {t('dash.perDay')}
            </small>
          </span>
          <span className="kpi-sub">{t('dash.safeHint', { n: Number(safe?.params.days ?? 0) })}</span>
        </div>

        <div className="card kpi">
          <span className="kpi-label">
            <span className="kpi-icon" style={{ background: 'var(--sky-soft)', color: 'var(--sky)' }}>
              <PiggyBank size={16} />
            </span>
            {t('dash.goal')}
          </span>
          {goal ? (
            <>
              <span className="kpi-value num">{Math.round((goal.saved / goal.target) * 100)}%</span>
              <Progress value={goal.saved} max={goal.target} label={goal.name} />
              <span className="kpi-sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {goal.name} · <span className="num">{money(goal.saved, { compact: true })}</span> / <span className="num">{money(goal.target, { compact: true })}</span>
              </span>
            </>
          ) : (
            <span className="kpi-sub">{t('dash.noGoal')}</span>
          )}
        </div>
      </section>

      <div className="dash-grid" style={{ marginTop: 16 }}>
        <section className="card span-7">
          <div className="card-head">
            <h2>{t('dash.trend')}</h2>
          </div>
          <Suspense fallback={<div className="chart-box" />}>
            <TrendChart labels={trend.labels} spend={trend.spend} income={trend.income} />
          </Suspense>
        </section>

        <section className="card span-5">
          <div className="card-head">
            <h2>{t('dash.categories')}</h2>
            <span className="badge">{monthLabel(thisKey, lang, 'long')}</span>
          </div>
          {cats.length ? (
            <Suspense fallback={<div className="donut-wrap"><div className="donut-box" /></div>}>
              <CategoryDonut data={cats} total={spent} />
            </Suspense>
          ) : (
            <div className="empty">
              <Inbox size={36} />
              {t('dash.noData')}
            </div>
          )}
        </section>

        <section className="span-12">
          <div className="card-head" style={{ marginBottom: 10 }}>
            <h2 style={{ fontSize: 17 }}>{t('dash.insights')}</h2>
            <a className="link" href="#/insights" style={{ fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
              {t('common.viewAll')}
            </a>
          </div>
          <div className="insights-grid">
            {insights.slice(0, 4).map((ins, i) => (
              <InsightCard key={ins.id} insight={ins} index={i} />
            ))}
          </div>
        </section>

        <section className="card span-6">
          <div className="card-head">
            <h2>{t('dash.upcoming')}</h2>
            <a className="link" href="#/subscriptions">
              {t('common.viewAll')}
            </a>
          </div>
          {upcoming.length ? (
            <ul className="list">
              {upcoming.map((s) => (
                <li key={s.key} className="row">
                  <CategoryAvatar category={s.category} />
                  <div className="row-main">
                    <div className="row-title">{s.merchant}</div>
                    <div className="row-sub">
                      {formatDate(s.nextRenewal, lang)} · {dueLabel(s.nextRenewal)}
                    </div>
                  </div>
                  <div className="row-amount num">{money(s.amount)}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t('dash.noUpcoming')}</p>
          )}
        </section>

        <section className="card span-6">
          <div className="card-head">
            <h2>{t('dash.recent')}</h2>
            <a className="link" href="#/transactions">
              {t('common.viewAll')}
            </a>
          </div>
          <ul className="list">
            {recent.map((tx) => (
              <li key={tx.id}>
                <button className="row" onClick={() => openTransaction(tx)}>
                  <CategoryAvatar category={tx.category} />
                  <div className="row-main">
                    <div className="row-title">{tx.merchant}</div>
                    <div className="row-sub">
                      {t(`cat.${tx.category}`)} · {formatDate(tx.date, lang)}
                    </div>
                  </div>
                  <div className={`row-amount num ${tx.kind === 'income' ? 'pos' : ''}`}>
                    {money(tx.kind === 'income' ? tx.amount : -tx.amount, { sign: true })}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
