import type { AppState, Transaction } from '../types'
import { round3, toISODate } from './format'

/** Small deterministic PRNG so the demo looks the same on every load. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const DEFAULT_SETTINGS: AppState['settings'] = {
  lang: 'en',
  theme: 'system',
  llm: { endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '' },
}

export function emptyState(): AppState {
  return {
    version: 1,
    onboarded: false,
    demo: false,
    demoBannerDismissed: false,
    profile: { name: '', university: '', monthlyIncome: 0, incomeDay: 1, startingBalance: 0 },
    transactions: [],
    budgets: {},
    goals: [],
    accounts: [],
    subscriptionUsage: {},
    settings: { ...DEFAULT_SETTINGS, llm: { ...DEFAULT_SETTINGS.llm } },
  }
}

/**
 * Six months of realistic spending for a university student in Amman:
 * monthly allowance + a part-time job, daily cafeteria, Careem and JETT rides,
 * Talabat orders, telecom bills, streaming plans (with an overlap and a price rise)
 * and a semester fee. The current month has a food-delivery spike so the
 * insights engine has something to say.
 */
export function generateDemoTransactions(today: Date = new Date(), seed = 2025): Transaction[] {
  const rnd = mulberry32(seed)
  const pick = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)]
  const between = (a: number, b: number) => round3(a + rnd() * (b - a))
  const txs: Transaction[] = []
  let n = 0
  const add = (d: Date, t: Omit<Transaction, 'id' | 'date'>) => {
    if (d > today) return
    txs.push({ id: `demo_${(n++).toString(36)}`, date: toISODate(d), ...t })
  }

  for (let m = 5; m >= 0; m--) {
    const y = today.getFullYear()
    const mo = today.getMonth() - m
    const daysInMonth = new Date(y, mo + 1, 0).getDate()
    const day = (d: number) => new Date(y, mo, Math.min(d, daysInMonth))
    const isCurrent = m === 0
    const monthIndex = new Date(y, mo, 1).getMonth()

    add(day(1), { amount: 250, kind: 'income', merchant: 'Family allowance (CliQ)', category: 'income' })
    if (m <= 3) add(day(15), { amount: 120, kind: 'income', merchant: 'Part-time salary — Campus IT help desk', category: 'income' })

    // Semester fees: September and February.
    if (monthIndex === 8 || monthIndex === 1) {
      add(day(4), { amount: 420, kind: 'income', merchant: 'Family transfer for tuition', category: 'income' })
      add(day(5), { amount: 412.5, kind: 'expense', merchant: 'University tuition — 15 credit hours', category: 'fees' })
      add(day(9), { amount: between(18, 32), kind: 'expense', merchant: 'Al-Jamea Bookshop', category: 'books' })
      add(day(11), { amount: between(4, 9), kind: 'expense', merchant: 'Copy Center printing', category: 'books' })
    }

    // Subscriptions & bills (stable amounts, monthly).
    add(day(3), { amount: 10, kind: 'expense', merchant: 'Zain postpaid', category: 'bills' })
    add(day(7), { amount: 15, kind: 'expense', merchant: 'Orange Fiber home internet', category: 'bills' })
    add(day(8), { amount: (today.getDate() >= 8 ? m === 0 : m <= 1) ? 7 : 6, kind: 'expense', merchant: 'Netflix', category: 'subscriptions' })
    add(day(12), { amount: 3.49, kind: 'expense', merchant: 'Spotify Premium', category: 'subscriptions' })
    add(day(18), { amount: 2.99, kind: 'expense', merchant: 'Anghami Plus', category: 'subscriptions' })
    add(day(21), { amount: 4.99, kind: 'expense', merchant: 'Shahid VIP', category: 'subscriptions' })
    add(day(25), { amount: 0.99, kind: 'expense', merchant: 'iCloud+ 50GB', category: 'subscriptions' })
    if (m >= 1) add(day(20), { amount: 5, kind: 'expense', merchant: 'Umniah prepaid top-up', category: 'bills' })

    // Campus days: cafeteria + transport, Sunday–Thursday.
    for (let d = 1; d <= daysInMonth; d++) {
      const date = day(d)
      const wd = date.getDay()
      const campus = wd >= 0 && wd <= 4 && (monthIndex !== 7 || rnd() < 0.3)
      if (campus) {
        if (rnd() < 0.75) add(date, { amount: between(1.25, 3.5), kind: 'expense', merchant: 'University cafeteria', category: 'food' })
        if (rnd() < 0.55) add(date, { amount: pick([0.5, 0.65, 0.85]), kind: 'expense', merchant: 'JETT / city bus', category: 'transport' })
        else if (rnd() < 0.45) add(date, { amount: between(2.2, 5.8), kind: 'expense', merchant: 'Careem', category: 'transport' })
      }
      if (rnd() < (isCurrent ? 0.34 : 0.17)) {
        add(date, { amount: between(4.5, 15.5), kind: 'expense', merchant: 'Talabat', category: 'food' })
      }
      if (rnd() < 0.06) add(date, { amount: between(1.5, 4.5), kind: 'expense', merchant: pick(['Dimitri\'s Coffee', 'Starbucks Rainbow St', 'Zaatar w Zeit']), category: 'food' })
    }

    // Groceries & shopping.
    add(day(4 + Math.floor(rnd() * 6)), { amount: between(11, 36), kind: 'expense', merchant: 'Carrefour City Mall', category: 'shopping' })
    add(day(19 + Math.floor(rnd() * 7)), { amount: between(8, 30), kind: 'expense', merchant: 'Carrefour Market', category: 'shopping' })
    if (rnd() < 0.6) add(day(16), { amount: between(15, 38), kind: 'expense', merchant: pick(['Zara Taj Mall', 'Shein', 'Noon']), category: 'shopping' })

    // Going out.
    add(day(8 + Math.floor(rnd() * 10)), { amount: pick([3.5, 7, 7, 10.5, 14]), kind: 'expense', merchant: 'Taj Cinemas', category: 'entertainment' })
    if (rnd() < 0.5) add(day(26), { amount: between(4, 12), kind: 'expense', merchant: pick(['PlayStation Store', 'Bowling at City Mall', 'Escape room Abdoun']), category: 'entertainment' })
    if (rnd() < 0.4) add(day(13), { amount: between(2, 6), kind: 'expense', merchant: 'Pharmacy 1', category: 'other' })
  }

  return txs.sort((a, b) => b.date.localeCompare(a.date))
}

export function demoState(today: Date = new Date(), prev?: AppState): AppState {
  const base = prev ?? emptyState()
  const goalDeadline = new Date(today.getFullYear(), today.getMonth() + 7, 1)
  return {
    ...base,
    onboarded: true,
    demo: true,
    demoBannerDismissed: false,
    profile: {
      name: 'Lina',
      university: 'University of Jordan',
      monthlyIncome: 370,
      incomeDay: 1,
      startingBalance: 40,
    },
    transactions: generateDemoTransactions(today),
    budgets: { food: 110, transport: 45, subscriptions: 20, shopping: 55, entertainment: 25, bills: 30, books: 15, other: 15 },
    goals: [
      { id: 'goal_laptop', name: 'New laptop', target: 650, saved: 240, deadline: toISODate(goalDeadline) },
      { id: 'goal_trip', name: 'Aqaba trip with friends', target: 120, saved: 95 },
    ],
    accounts: [],
    subscriptionUsage: { 'shahid vip': 'rarely' },
  }
}
