import type { Lang } from '../types'

export function formatJOD(value: number, lang: Lang = 'en', opts: { sign?: boolean; compact?: boolean } = {}): string {
  const abs = Math.abs(value)
  const digits = opts.compact ? (abs >= 100 ? 0 : 2) : 3
  const num = new Intl.NumberFormat(lang === 'ar' ? 'ar-JO' : 'en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(abs)
  const sign = value < 0 ? '−' : opts.sign && value > 0 ? '+' : ''
  return lang === 'ar' ? `${sign}${num} د.أ` : `${sign}JD ${num}`
}

export function round3(n: number): number {
  return Math.round(n * 1000) / 1000
}

/** YYYY-MM-DD in local time. */
export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/** YYYY-MM month key. */
export function monthKey(d: Date | string): string {
  const date = typeof d === 'string' ? parseISODate(d) : d
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function addMonths(d: Date, n: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1)
  const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate()
  r.setDate(Math.min(d.getDate(), last))
  return r
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

export function daysBetween(a: Date, b: Date): number {
  const ms = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() -
    new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()
  return Math.round(ms / 86_400_000)
}

export function formatDate(s: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-JO' : 'en-GB', opts).format(parseISODate(s))
}

export function monthLabel(key: string, lang: Lang, style: 'short' | 'long' = 'short'): string {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-JO' : 'en-GB', { month: style }).format(parseISODate(`${key}-01`))
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`
}

export function normalizeMerchant(name: string): string {
  return name
    .toLowerCase()
    .replace(/\*.*$/, '')
    .replace(/[^a-z0-9\u0600-\u06ff ]/g, ' ')
    .replace(/\b(jo|amman|jor|ltd|llc|com|subscription|sub|payment)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
