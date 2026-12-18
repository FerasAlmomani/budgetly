import type { CategoryId, SubscriptionUsage, Transaction } from '../types'
import { addDays, daysBetween, normalizeMerchant, parseISODate, round3, toISODate } from './format'

export type Cadence = 'weekly' | 'monthly' | 'yearly'
export type SubscriptionFlag = 'duplicate' | 'unused' | 'price_increase'

export interface Subscription {
  key: string
  merchant: string
  category: CategoryId
  cadence: Cadence
  /** Latest charged amount. */
  amount: number
  monthlyCost: number
  annualCost: number
  chargeCount: number
  firstCharge: string
  lastCharge: string
  nextRenewal: string
  /** False when the charges stopped (missed more than one cycle). */
  active: boolean
  flags: SubscriptionFlag[]
  /** Key of the overlapping subscription, when flagged as duplicate. */
  duplicateOf?: string
  previousAmount?: number
}

const CADENCES: { cadence: Cadence; min: number; max: number; days: number; perMonth: number }[] = [
  { cadence: 'weekly', min: 5, max: 9, days: 7, perMonth: 52 / 12 },
  { cadence: 'monthly', min: 25, max: 35, days: 30, perMonth: 1 },
  { cadence: 'yearly', min: 340, max: 390, days: 365, perMonth: 1 / 12 },
]

/** Services that overlap: paying for two in the same group is usually waste. */
const SERVICE_GROUPS: Record<string, RegExp> = {
  music: /spotify|anghami|apple music|deezer|youtube music/,
  video: /netflix|shahid|osn|disney|prime video|starz|tod/,
  storage: /icloud|google one|dropbox|onedrive/,
}

const RECURRING_CATEGORIES = new Set<CategoryId>(['subscriptions', 'bills'])

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function serviceGroup(key: string): string | undefined {
  return Object.entries(SERVICE_GROUPS).find(([, re]) => re.test(key))?.[0]
}

/**
 * Detects recurring charges: the same (normalised) merchant charged at a regular
 * interval with a stable amount. Needs at least 2 charges for monthly/yearly and
 * 3 for weekly so a coincidental repeat purchase is not mistaken for a plan.
 */
export function detectSubscriptions(
  transactions: Transaction[],
  today: Date = new Date(),
  usage: Record<string, SubscriptionUsage> = {},
): Subscription[] {
  const groups = new Map<string, Transaction[]>()
  for (const tx of transactions) {
    if (tx.kind !== 'expense') continue
    if (tx.category === 'fees') continue
    const key = normalizeMerchant(tx.merchant)
    if (!key) continue
    const list = groups.get(key) ?? []
    list.push(tx)
    groups.set(key, list)
  }

  const subs: Subscription[] = []
  for (const [key, txs] of groups) {
    if (txs.length < 2) continue
    const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date))
    const intervals: number[] = []
    for (let i = 1; i < sorted.length; i++) {
      intervals.push(daysBetween(parseISODate(sorted[i - 1].date), parseISODate(sorted[i].date)))
    }
    const med = median(intervals)
    const match = CADENCES.find((c) => med >= c.min && med <= c.max)
    if (!match) continue
    if (match.cadence === 'weekly' && sorted.length < 3) continue
    // Every interval should roughly fit the cadence (allow one skipped cycle).
    const regular = intervals.filter((d) => d >= match.min && d <= match.max * 2.1).length
    if (regular / intervals.length < 0.75) continue

    // Amounts must be stable. Plans and bills may drift a little (price changes, usage);
    // anything else (groceries, food) only counts when the amount is practically identical.
    const amounts = sorted.map((t) => t.amount)
    const medAmount = median(amounts)
    const tolerance = RECURRING_CATEGORIES.has(sorted[sorted.length - 1].category) ? 0.2 : 0.03
    const stable = amounts.filter((a) => Math.abs(a - medAmount) <= medAmount * tolerance).length
    if (stable / amounts.length < 0.8) continue

    const last = sorted[sorted.length - 1]
    const prev = sorted[sorted.length - 2]
    const lastDate = parseISODate(last.date)
    let next = addDays(lastDate, match.days)
    if (match.cadence === 'monthly') next = new Date(lastDate.getFullYear(), lastDate.getMonth() + 1, lastDate.getDate())
    if (match.cadence === 'yearly') next = new Date(lastDate.getFullYear() + 1, lastDate.getMonth(), lastDate.getDate())
    const active = daysBetween(lastDate, today) <= match.max * 1.6

    const flags: SubscriptionFlag[] = []
    if (prev && last.amount > prev.amount * 1.05) flags.push('price_increase')
    if (usage[key] === 'rarely') flags.push('unused')

    subs.push({
      key,
      merchant: last.merchant,
      category: last.category,
      cadence: match.cadence,
      amount: last.amount,
      monthlyCost: round3(last.amount * match.perMonth),
      annualCost: round3(last.amount * match.perMonth * 12),
      chargeCount: sorted.length,
      firstCharge: sorted[0].date,
      lastCharge: last.date,
      nextRenewal: toISODate(next),
      active,
      flags,
      previousAmount: flags.includes('price_increase') ? prev.amount : undefined,
    })
  }

  // Duplicate detection among active subscriptions in the same service group:
  // keep the most expensive (likely the primary), flag the others.
  const byGroup = new Map<string, Subscription[]>()
  for (const s of subs) {
    if (!s.active) continue
    const g = serviceGroup(s.key)
    if (!g) continue
    byGroup.set(g, [...(byGroup.get(g) ?? []), s])
  }
  for (const list of byGroup.values()) {
    if (list.length < 2) continue
    const ranked = [...list].sort((a, b) => b.monthlyCost - a.monthlyCost)
    for (const s of ranked.slice(1)) {
      s.flags.push('duplicate')
      s.duplicateOf = ranked[0].merchant
    }
  }

  return subs.sort((a, b) => Number(b.active) - Number(a.active) || b.monthlyCost - a.monthlyCost)
}

export function isCancelCandidate(s: Subscription): boolean {
  return s.active && (s.flags.includes('unused') || s.flags.includes('duplicate'))
}
