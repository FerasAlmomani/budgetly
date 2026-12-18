import type { CategoryId, Transaction } from '../types'
import { ALL_CATEGORIES, guessCategory } from './categories'
import { round3, toISODate, uid } from './format'

const HEADER = ['date', 'merchant', 'amount', 'type', 'category', 'note']

function escape(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

export function toCSV(txs: Transaction[]): string {
  const rows = txs.map((t) =>
    [t.date, t.merchant, t.amount.toFixed(3), t.kind, t.category, t.note ?? ''].map((v) => escape(String(v))).join(','),
  )
  return [HEADER.join(','), ...rows].join('\n')
}

/** RFC4180-ish parser: handles quoted fields, escaped quotes and CRLF. */
export function parseCSVRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      if (row.some((f) => f.trim() !== '')) rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  row.push(field)
  if (row.some((f) => f.trim() !== '')) rows.push(row)
  return rows
}

function parseDate(s: string): string | null {
  const v = s.trim()
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return toISODate(new Date(+m[1], +m[2] - 1, +m[3]))
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/) // DD/MM/YYYY (common in Jordanian bank exports)
  if (m) return toISODate(new Date(+m[3], +m[2] - 1, +m[1]))
  return null
}

export interface CSVImportResult {
  transactions: Transaction[]
  skipped: number
}

/**
 * Accepts Budgetly's own export and typical bank exports. Recognised columns:
 * date, merchant|description|payee, amount (negative = expense) or debit/credit,
 * type, category, note.
 */
export function fromCSV(text: string): CSVImportResult {
  const rows = parseCSVRows(text.replace(/^\uFEFF/, ''))
  if (rows.length < 2) return { transactions: [], skipped: 0 }
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h))
  const iDate = col('date', 'transaction date', 'value date')
  const iMerchant = col('merchant', 'description', 'payee', 'details', 'narrative')
  const iAmount = col('amount', 'value')
  const iDebit = col('debit', 'withdrawal')
  const iCredit = col('credit', 'deposit')
  const iType = col('type', 'kind')
  const iCat = col('category')
  const iNote = col('note', 'notes', 'memo')
  const valid = new Set<string>(ALL_CATEGORIES.map((c) => c.id))

  const txs: Transaction[] = []
  let skipped = 0
  for (const r of rows.slice(1)) {
    const date = iDate >= 0 ? parseDate(r[iDate] ?? '') : null
    const merchant = (iMerchant >= 0 ? r[iMerchant] : '')?.trim() || 'Unknown'
    const num = (s?: string) => Number((s ?? '').replace(/[^0-9.-]/g, ''))
    let amount = NaN
    let kind: Transaction['kind'] = 'expense'
    if (iAmount >= 0 && r[iAmount]?.trim()) {
      amount = num(r[iAmount])
      if (amount < 0) {
        amount = -amount
        kind = 'expense'
      } else if (iType < 0) kind = 'expense'
    } else if (iDebit >= 0 || iCredit >= 0) {
      const debit = num(r[iDebit])
      const credit = num(r[iCredit])
      if (credit > 0) {
        amount = credit
        kind = 'income'
      } else {
        amount = debit
      }
    }
    if (iType >= 0) {
      const t = (r[iType] ?? '').trim().toLowerCase()
      if (t === 'income' || t === 'credit') kind = 'income'
      if (t === 'expense' || t === 'debit') kind = 'expense'
    }
    if (!date || !Number.isFinite(amount) || amount <= 0) {
      skipped++
      continue
    }
    const rawCat = iCat >= 0 ? (r[iCat] ?? '').trim().toLowerCase() : ''
    let category: CategoryId = valid.has(rawCat) ? (rawCat as CategoryId) : guessCategory(merchant)
    if (kind === 'income') category = 'income'
    else if (category === 'income') category = 'other'
    txs.push({
      id: uid('csv'),
      date,
      merchant,
      amount: round3(amount),
      kind,
      category,
      note: iNote >= 0 ? r[iNote]?.trim() || undefined : undefined,
    })
  }
  return { transactions: txs, skipped }
}

export function download(filename: string, content: string, type = 'text/csv;charset=utf-8'): void {
  const blob = new Blob(['\uFEFF', content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
