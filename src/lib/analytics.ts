import type { AppState, CategoryId, Profile, Transaction } from '../types'
import { addMonths, monthKey, parseISODate, round3 } from './format'

export function sum(xs: number[]): number {
  return round3(xs.reduce((a, b) => a + b, 0))
}

export function expenses(txs: Transaction[]): Transaction[] {
  return txs.filter((t) => t.kind === 'expense')
}

export function inMonth(txs: Transaction[], key: string): Transaction[] {
  return txs.filter((t) => t.date.startsWith(key))
}

export function spendInMonth(txs: Transaction[], key: string): number {
  return sum(expenses(inMonth(txs, key)).map((t) => t.amount))
}

export function incomeInMonth(txs: Transaction[], key: string): number {
  return sum(inMonth(txs, key).filter((t) => t.kind === 'income').map((t) => t.amount))
}

/** Spend in a month up to (and including) a given day of month. */
export function spendToDay(txs: Transaction[], key: string, day: number): number {
  return sum(
    expenses(inMonth(txs, key))
      .filter((t) => parseISODate(t.date).getDate() <= day)
      .map((t) => t.amount),
  )
}

export function byCategory(txs: Transaction[]): Partial<Record<CategoryId, number>> {
  const out: Partial<Record<CategoryId, number>> = {}
  for (const t of expenses(txs)) out[t.category] = round3((out[t.category] ?? 0) + t.amount)
  return out
}

export function lastMonths(today: Date, n: number): string[] {
  const keys: string[] = []
  for (let i = n - 1; i >= 0; i--) keys.push(monthKey(addMonths(new Date(today.getFullYear(), today.getMonth(), 1), -i)))
  return keys
}

export function balance(state: Pick<AppState, 'transactions' | 'profile'>): number {
  let b = state.profile.startingBalance
  for (const t of state.transactions) b += t.kind === 'income' ? t.amount : -t.amount
  return round3(b)
}

export function totalBudget(state: Pick<AppState, 'budgets' | 'profile'>): number {
  const total = sum(Object.values(state.budgets).filter((v): v is number => typeof v === 'number'))
  return total > 0 ? total : state.profile.monthlyIncome
}

/** Start (inclusive) and end (exclusive) of the current allowance cycle. */
export function allowanceCycle(profile: Profile, today: Date): { start: Date; end: Date } {
  const day = Math.min(Math.max(profile.incomeDay || 1, 1), 28)
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), day)
  if (today.getDate() >= day) {
    return { start: thisMonth, end: new Date(today.getFullYear(), today.getMonth() + 1, day) }
  }
  return { start: new Date(today.getFullYear(), today.getMonth() - 1, day), end: thisMonth }
}

export function merchantStats(txs: Transaction[]): { merchant: string; total: number; count: number }[] {
  const map = new Map<string, { merchant: string; total: number; count: number }>()
  for (const t of expenses(txs)) {
    const k = t.merchant.trim().toLowerCase()
    const cur = map.get(k) ?? { merchant: t.merchant, total: 0, count: 0 }
    cur.total = round3(cur.total + t.amount)
    cur.count++
    map.set(k, cur)
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
}

export function budgetTone(spent: number, limit: number): 'ok' | 'warn' | 'over' {
  if (limit <= 0) return 'ok'
  const r = spent / limit
  return r >= 1 ? 'over' : r >= 0.8 ? 'warn' : 'ok'
}
