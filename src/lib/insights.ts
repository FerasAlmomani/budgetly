import type { AppState, CategoryId } from '../types'
import {
  allowanceCycle,
  byCategory,
  expenses,
  incomeInMonth,
  inMonth,
  lastMonths,
  merchantStats,
  spendInMonth,
  spendToDay,
  sum,
} from './analytics'
import { addMonths, daysBetween, monthKey, parseISODate, round3, toISODate } from './format'
import { detectSubscriptions, isCancelCandidate, type Subscription } from './subscriptions'

export type InsightKind =
  | 'safe_to_spend'
  | 'over_budget_pace'
  | 'spending_up'
  | 'spending_down'
  | 'category_spike'
  | 'budget_exceeded'
  | 'budget_warning'
  | 'subscription_waste'
  | 'price_increase'
  | 'savings_on_track'
  | 'savings_off_track'
  | 'savings_negative'
  | 'top_merchant'

export type Severity = 'positive' | 'info' | 'warning' | 'danger'

export interface Insight {
  id: string
  kind: InsightKind
  severity: Severity
  /** Values interpolated into the localised message. Numbers are JOD unless named pct/days/count. */
  params: Record<string, string | number>
  /** Higher = more important. Used for ordering. */
  priority: number
}

export type InsightInput = Pick<AppState, 'transactions' | 'profile' | 'budgets' | 'goals' | 'subscriptionUsage'>

const SEVERITY_WEIGHT: Record<Severity, number> = { danger: 300, warning: 200, info: 100, positive: 50 }

export function generateInsights(input: InsightInput, today: Date = new Date(), subs?: Subscription[]): Insight[] {
  const { transactions: txs, profile, budgets, goals } = input
  const out: Insight[] = []
  const push = (kind: InsightKind, severity: Severity, params: Insight['params'], boost = 0, id: string = kind) =>
    out.push({ id, kind, severity, params, priority: SEVERITY_WEIGHT[severity] + boost })

  const subscriptions = subs ?? detectSubscriptions(txs, today, input.subscriptionUsage)
  const thisKey = monthKey(today)
  const lastKey = monthKey(addMonths(new Date(today.getFullYear(), today.getMonth(), 1), -1))
  const dayOfMonth = today.getDate()
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()

  // 1. Safe to spend per day until the next allowance.
  if (profile.monthlyIncome > 0) {
    const { start, end } = allowanceCycle(profile, today)
    const startIso = toISODate(start)
    const todayIso = toISODate(today)
    const spentInCycle = sum(expenses(txs).filter((t) => t.date >= startIso && t.date <= todayIso).map((t) => t.amount))
    const endIso = toISODate(end)
    const committed = sum(
      subscriptions.filter((s) => s.active && s.nextRenewal > todayIso && s.nextRenewal < endIso).map((s) => s.amount),
    )
    const daysLeft = Math.max(1, daysBetween(today, end))
    const available = round3(profile.monthlyIncome - spentInCycle - committed)
    const perDay = round3(available / daysLeft)
    const severity: Severity = available <= 0 ? 'danger' : perDay < 3 ? 'warning' : 'positive'
    push('safe_to_spend', severity, { perDay: Math.max(0, perDay), available, days: daysLeft, committed }, 40)
  }

  // 2. Month-over-month pace (same day of month, so a half month isn't compared to a full one).
  const mtd = spendToDay(txs, thisKey, dayOfMonth)
  const lastToDay = spendToDay(txs, lastKey, dayOfMonth)
  if (lastToDay > 0 && dayOfMonth >= 3) {
    const pct = Math.round(((mtd - lastToDay) / lastToDay) * 100)
    if (pct >= 15) push('spending_up', pct >= 40 ? 'danger' : 'warning', { pct, amount: round3(mtd - lastToDay) }, pct / 10)
    else if (pct <= -10) push('spending_down', 'positive', { pct: Math.abs(pct), amount: round3(lastToDay - mtd) })
  }

  // 3. Budgets per category + overall pace.
  const catThis = byCategory(inMonth(txs, thisKey))
  for (const [cat, limit] of Object.entries(budgets) as [CategoryId, number][]) {
    if (!limit || limit <= 0) continue
    const spent = catThis[cat] ?? 0
    const pct = Math.round((spent / limit) * 100)
    if (pct >= 100) push('budget_exceeded', 'danger', { category: cat, spent, limit, pct, over: round3(spent - limit) }, pct / 20, `budget_exceeded_${cat}`)
    else if (pct >= 80) push('budget_warning', 'warning', { category: cat, spent, limit, pct, left: round3(limit - spent) }, pct / 20, `budget_warning_${cat}`)
  }
  const totalLimit = sum(Object.values(budgets).filter((v): v is number => typeof v === 'number'))
  if (totalLimit > 0 && dayOfMonth >= 5) {
    const projected = round3((mtd / dayOfMonth) * daysInMonth)
    if (projected > totalLimit * 1.05 && mtd < totalLimit) {
      push('over_budget_pace', 'warning', { projected, limit: totalLimit, over: round3(projected - totalLimit) }, 5)
    }
  }

  // 4. Category spikes vs the average of the previous 3 months (projected for the current month).
  const prevKeys = lastMonths(today, 4).slice(0, 3)
  const prevCats = prevKeys.map((k) => byCategory(inMonth(txs, k)))
  const monthsWithData = prevKeys.filter((k) => spendInMonth(txs, k) > 0).length
  if (monthsWithData >= 2 && dayOfMonth >= 7) {
    const spikes: { cat: CategoryId; projected: number; avg: number; pct: number }[] = []
    for (const [cat, spent] of Object.entries(catThis) as [CategoryId, number][]) {
      if (cat === 'fees' || cat === 'books' || cat === 'bills' || cat === 'subscriptions') continue // seasonal or fixed
      const avg = round3(prevCats.reduce((a, c) => a + (c[cat] ?? 0), 0) / monthsWithData)
      const projected = round3((spent / dayOfMonth) * daysInMonth)
      if (avg > 0 && projected > avg * 1.3 && projected - avg >= 10) {
        spikes.push({ cat, projected, avg, pct: Math.round(((projected - avg) / avg) * 100) })
      }
    }
    spikes
      .sort((a, b) => b.projected - b.avg - (a.projected - a.avg))
      .slice(0, 2)
      .forEach((s) =>
        push('category_spike', 'warning', { category: s.cat, projected: s.projected, avg: s.avg, pct: s.pct }, s.pct / 20, `category_spike_${s.cat}`),
      )
  }

  // 5. Subscription waste + price increases.
  const candidates = subscriptions.filter(isCancelCandidate)
  if (candidates.length) {
    const monthly = sum(candidates.map((s) => s.monthlyCost))
    push('subscription_waste', 'warning', {
      count: candidates.length,
      monthly,
      annual: round3(monthly * 12),
      names: candidates.map((s) => s.merchant).join(', '),
    }, 15)
  }
  for (const s of subscriptions.filter((s) => s.active && s.flags.includes('price_increase'))) {
    push('price_increase', 'info', { merchant: s.merchant, from: s.previousAmount ?? 0, to: s.amount }, 0, `price_increase_${s.key}`)
  }

  // 6. Savings projection based on the average net of the last 3 full months.
  const net = prevKeys.map((k) => incomeInMonth(txs, k) - spendInMonth(txs, k))
  const avgNet = round3(net.reduce((a, b) => a + b, 0) / prevKeys.length)
  const goal = goals.find((g) => g.saved < g.target)
  if (goal && monthsWithData >= 2) {
    const remaining = round3(goal.target - goal.saved)
    if (avgNet <= 0) {
      push('savings_negative', 'danger', { goal: goal.name, avgNet }, 10)
    } else {
      const months = Math.ceil(remaining / avgNet)
      const eta = toISODate(addMonths(new Date(today.getFullYear(), today.getMonth(), 1), months))
      const monthsToDeadline = goal.deadline
        ? Math.max(0, (parseISODate(goal.deadline).getFullYear() - today.getFullYear()) * 12 + parseISODate(goal.deadline).getMonth() - today.getMonth())
        : undefined
      const onTrack = monthsToDeadline === undefined || months <= monthsToDeadline
      const needed = monthsToDeadline ? round3(remaining / Math.max(1, monthsToDeadline)) : avgNet
      push(onTrack ? 'savings_on_track' : 'savings_off_track', onTrack ? 'positive' : 'warning', {
        goal: goal.name,
        months,
        eta,
        avgNet,
        needed,
        remaining,
      }, onTrack ? 0 : 8)
    }
  }

  // 7. Top merchant this month (only when it is a meaningful share).
  const top = merchantStats(inMonth(txs, thisKey))[0]
  if (top && mtd > 0 && top.total / mtd >= 0.15 && top.count >= 3) {
    push('top_merchant', 'info', { merchant: top.merchant, total: top.total, count: top.count, pct: Math.round((top.total / mtd) * 100) })
  }

  return out.sort((a, b) => b.priority - a.priority)
}
