import { describe, expect, it } from 'vitest'
import { fromCSV, toCSV } from './csv'

describe('CSV', () => {
  it('round-trips Budgetly exports', () => {
    const csv = toCSV([
      { id: '1', date: '2026-05-01', merchant: 'Talabat, Abdoun', amount: 7.25, kind: 'expense', category: 'food', note: 'pizza "night"' },
      { id: '2', date: '2026-05-02', merchant: 'Allowance', amount: 300, kind: 'income', category: 'income' },
    ])
    const { transactions, skipped } = fromCSV(csv)
    expect(skipped).toBe(0)
    expect(transactions[0]).toMatchObject({ merchant: 'Talabat, Abdoun', amount: 7.25, kind: 'expense', category: 'food', note: 'pizza "night"' })
    expect(transactions[1]).toMatchObject({ kind: 'income', category: 'income', amount: 300 })
  })

  it('reads bank-style exports with DD/MM/YYYY dates and debit/credit columns', () => {
    const csv = 'Value Date,Description,Debit,Credit\n03/05/2026,CAREEM RIDE,3.250,\n01/05/2026,Salary,,450.000\nbad,row,,'
    const { transactions, skipped } = fromCSV(csv)
    expect(skipped).toBe(1)
    expect(transactions[0]).toMatchObject({ date: '2026-05-03', amount: 3.25, kind: 'expense', category: 'transport' })
    expect(transactions[1]).toMatchObject({ date: '2026-05-01', amount: 450, kind: 'income' })
  })
})
