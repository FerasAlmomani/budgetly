import { describe, expect, it } from 'vitest'
import type { Transaction } from '../types'
import { generateDemoTransactions } from './demo'
import { generateInsights, type InsightInput } from './insights'

let n = 0
const exp = (date: string, merchant: string, amount: number, category: Transaction['category'] = 'food'): Transaction => ({
  id: `e${n++}`,
  date,
  merchant,
  amount,
  kind: 'expense',
  category,
})
const inc = (date: string, amount: number): Transaction => ({ id: `i${n++}`, date, merchant: 'Allowance', amount, kind: 'income', category: 'income' })

const base = (transactions: Transaction[], extra: Partial<InsightInput> = {}): InsightInput => ({
  transactions,
  profile: { name: 'Test', university: 'UJ', monthlyIncome: 300, incomeDay: 1, startingBalance: 0 },
  budgets: {},
  goals: [],
  subscriptionUsage: {},
  ...extra,
})

const kinds = (xs: { kind: string }[]) => xs.map((x) => x.kind)

describe('generateInsights', () => {
  it('computes safe-to-spend per day until the next allowance', () => {
    const today = new Date(2026, 4, 11) // 11 May, allowance on the 1st -> 21 days left
    const res = generateInsights(base([inc('2026-05-01', 300), exp('2026-05-05', 'Carrefour', 90, 'shopping')]), today)
    const safe = res.find((i) => i.kind === 'safe_to_spend')!
    expect(safe.params.days).toBe(21)
    expect(safe.params.available).toBe(210)
    expect(safe.params.perDay).toBe(10)
    expect(safe.severity).toBe('positive')
  })

  it('subtracts upcoming subscription renewals from what is safe to spend', () => {
    const today = new Date(2026, 4, 11)
    const txs = [inc('2026-05-01', 300), exp('2026-03-20', 'Netflix', 7, 'subscriptions'), exp('2026-04-20', 'Netflix', 7, 'subscriptions')]
    const safe = generateInsights(base(txs), today).find((i) => i.kind === 'safe_to_spend')!
    expect(safe.params.committed).toBe(7)
    expect(safe.params.available).toBe(293)
  })

  it('flags danger when the cycle budget is already gone', () => {
    const today = new Date(2026, 4, 20)
    const safe = generateInsights(base([exp('2026-05-02', 'Laptop repair', 320, 'other')]), today).find((i) => i.kind === 'safe_to_spend')!
    expect(safe.severity).toBe('danger')
    expect(safe.params.perDay).toBe(0)
  })

  it('detects overspending vs the same point last month', () => {
    const today = new Date(2026, 4, 10)
    const txs = [exp('2026-04-05', 'Talabat', 40), exp('2026-05-05', 'Talabat', 70)]
    const up = generateInsights(base(txs), today).find((i) => i.kind === 'spending_up')!
    expect(up.params.pct).toBe(75)
    expect(up.severity).toBe('danger')
  })

  it('praises lower spending', () => {
    const today = new Date(2026, 4, 10)
    const res = generateInsights(base([exp('2026-04-05', 'Talabat', 100), exp('2026-05-05', 'Talabat', 50)]), today)
    expect(kinds(res)).toContain('spending_down')
  })

  it('raises budget warnings at 80% and alerts above 100%', () => {
    const today = new Date(2026, 4, 15)
    const txs = [exp('2026-05-03', 'Talabat', 85), exp('2026-05-04', 'Careem', 60, 'transport')]
    const res = generateInsights(base(txs, { budgets: { food: 100, transport: 50 } }), today)
    expect(res.find((i) => i.id === 'budget_warning_food')?.params.pct).toBe(85)
    expect(res.find((i) => i.id === 'budget_exceeded_transport')?.params.over).toBe(10)
  })

  it('detects category spikes against the 3-month average', () => {
    const today = new Date(2026, 4, 15) // halfway through May (31 days)
    const txs = [
      exp('2026-02-10', 'Talabat', 40),
      exp('2026-03-10', 'Talabat', 40),
      exp('2026-04-10', 'Talabat', 40),
      exp('2026-05-10', 'Talabat', 45), // projects to ~93 JD for the month
    ]
    const spike = generateInsights(base(txs), today).find((i) => i.kind === 'category_spike')!
    expect(spike.params.category).toBe('food')
    expect(spike.params.avg).toBe(40)
    expect(Number(spike.params.projected)).toBeCloseTo(93, 0)
  })

  it('totals subscription waste from cancel candidates', () => {
    const today = new Date(2026, 4, 25)
    const txs = [
      exp('2026-03-21', 'Shahid VIP', 4.99, 'subscriptions'),
      exp('2026-04-21', 'Shahid VIP', 4.99, 'subscriptions'),
      exp('2026-05-21', 'Shahid VIP', 4.99, 'subscriptions'),
    ]
    const waste = generateInsights(base(txs, { subscriptionUsage: { 'shahid vip': 'rarely' } }), today).find((i) => i.kind === 'subscription_waste')!
    expect(waste.params.count).toBe(1)
    expect(waste.params.annual).toBeCloseTo(59.88, 2)
  })

  it('projects when a savings goal will be reached', () => {
    const today = new Date(2026, 4, 5)
    const txs: Transaction[] = []
    for (const m of ['02', '03', '04']) {
      txs.push(inc(`2026-${m}-01`, 300), exp(`2026-${m}-10`, 'Rent share', 250, 'bills'))
    }
    const res = generateInsights(base(txs, { goals: [{ id: 'g', name: 'Laptop', target: 400, saved: 100 }] }), today)
    const g = res.find((i) => i.kind === 'savings_on_track')!
    expect(g.params.avgNet).toBe(50)
    expect(g.params.months).toBe(6)
  })

  it('warns when a goal deadline is out of reach', () => {
    const today = new Date(2026, 4, 5)
    const txs: Transaction[] = []
    for (const m of ['02', '03', '04']) txs.push(inc(`2026-${m}-01`, 300), exp(`2026-${m}-10`, 'Rent share', 280, 'bills'))
    const res = generateInsights(
      base(txs, { goals: [{ id: 'g', name: 'Trip', target: 300, saved: 0, deadline: '2026-08-01' }] }),
      today,
    )
    const g = res.find((i) => i.kind === 'savings_off_track')!
    expect(g.params.needed).toBe(100)
  })

  it('orders insights by severity and produces a rich set for the demo profile', () => {
    const today = new Date(2026, 11, 18)
    const res = generateInsights(
      base(generateDemoTransactions(today), {
        profile: { name: 'Lina', university: 'UJ', monthlyIncome: 440, incomeDay: 1, startingBalance: 185 },
        budgets: { food: 120, transport: 45, subscriptions: 20 },
        goals: [{ id: 'g', name: 'Laptop', target: 650, saved: 240 }],
        subscriptionUsage: { 'shahid vip': 'rarely' },
      }),
      today,
    )
    expect(res.length).toBeGreaterThanOrEqual(5)
    expect(kinds(res)).toEqual(expect.arrayContaining(['safe_to_spend', 'subscription_waste']))
    for (let i = 1; i < res.length; i++) expect(res[i - 1].priority).toBeGreaterThanOrEqual(res[i].priority)
  })
})
