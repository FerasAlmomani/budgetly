import { describe, expect, it } from 'vitest'
import type { Transaction } from '../types'
import { detectSubscriptions, isCancelCandidate } from './subscriptions'

let n = 0
const tx = (date: string, merchant: string, amount: number, category: Transaction['category'] = 'subscriptions'): Transaction => ({
  id: `t${n++}`,
  date,
  merchant,
  amount,
  kind: 'expense',
  category,
})

const TODAY = new Date(2026, 4, 20) // 20 May 2026

describe('detectSubscriptions', () => {
  it('detects a stable monthly charge and predicts the next renewal', () => {
    const subs = detectSubscriptions(
      [tx('2026-02-08', 'Netflix', 6), tx('2026-03-08', 'Netflix', 6), tx('2026-04-08', 'Netflix', 6), tx('2026-05-08', 'Netflix', 6)],
      TODAY,
    )
    expect(subs).toHaveLength(1)
    expect(subs[0]).toMatchObject({ merchant: 'Netflix', cadence: 'monthly', amount: 6, monthlyCost: 6, annualCost: 72, active: true })
    expect(subs[0].nextRenewal).toBe('2026-06-08')
  })

  it('groups merchant name variants together', () => {
    const subs = detectSubscriptions(
      [tx('2026-03-12', 'SPOTIFY*Premium', 3.49), tx('2026-04-12', 'Spotify', 3.49), tx('2026-05-12', 'spotify', 3.49)],
      TODAY,
    )
    expect(subs).toHaveLength(1)
    expect(subs[0].chargeCount).toBe(3)
  })

  it('ignores frequent purchases with varying amounts (e.g. food delivery)', () => {
    const amounts = [4.5, 12, 7.25, 15.5, 5, 9.75, 13]
    const txs = amounts.map((a, i) => tx(`2026-05-${String(1 + i * 2).padStart(2, '0')}`, 'Talabat', a, 'food'))
    expect(detectSubscriptions(txs, TODAY)).toHaveLength(0)
  })

  it('ignores irregular repeat purchases', () => {
    const txs = [tx('2026-01-03', 'Zara', 25, 'shopping'), tx('2026-01-19', 'Zara', 25, 'shopping'), tx('2026-04-30', 'Zara', 25, 'shopping')]
    expect(detectSubscriptions(txs, TODAY)).toHaveLength(0)
  })

  it('flags price increases', () => {
    const subs = detectSubscriptions([tx('2026-03-08', 'Netflix', 6), tx('2026-04-08', 'Netflix', 6), tx('2026-05-08', 'Netflix', 7)], TODAY)
    expect(subs[0].flags).toContain('price_increase')
    expect(subs[0].previousAmount).toBe(6)
  })

  it('flags overlapping services in the same group as duplicates (cheaper one)', () => {
    const subs = detectSubscriptions(
      [
        tx('2026-03-12', 'Spotify Premium', 3.49),
        tx('2026-04-12', 'Spotify Premium', 3.49),
        tx('2026-05-12', 'Spotify Premium', 3.49),
        tx('2026-03-18', 'Anghami Plus', 2.99),
        tx('2026-04-18', 'Anghami Plus', 2.99),
        tx('2026-05-18', 'Anghami Plus', 2.99),
      ],
      TODAY,
    )
    const anghami = subs.find((s) => s.merchant === 'Anghami Plus')!
    const spotify = subs.find((s) => s.merchant === 'Spotify Premium')!
    expect(anghami.flags).toContain('duplicate')
    expect(anghami.duplicateOf).toBe('Spotify Premium')
    expect(spotify.flags).not.toContain('duplicate')
    expect(isCancelCandidate(anghami)).toBe(true)
  })

  it('marks user-reported rarely used plans as cancel candidates', () => {
    const subs = detectSubscriptions(
      [tx('2026-03-21', 'Shahid VIP', 4.99), tx('2026-04-21', 'Shahid VIP', 4.99)],
      TODAY,
      { 'shahid vip': 'rarely' },
    )
    expect(subs[0].flags).toContain('unused')
    expect(isCancelCandidate(subs[0])).toBe(true)
  })

  it('marks subscriptions that stopped charging as inactive', () => {
    const subs = detectSubscriptions([tx('2025-12-01', 'OSN+', 5), tx('2026-01-01', 'OSN+', 5), tx('2026-02-01', 'OSN+', 5)], TODAY)
    expect(subs[0].active).toBe(false)
    expect(isCancelCandidate(subs[0])).toBe(false)
  })

  it('detects yearly plans', () => {
    const subs = detectSubscriptions([tx('2025-01-10', 'iCloud+ annual', 9.99), tx('2026-01-10', 'iCloud+ annual', 9.99)], TODAY)
    expect(subs[0].cadence).toBe('yearly')
    expect(subs[0].monthlyCost).toBeCloseTo(0.833, 3)
  })
})
