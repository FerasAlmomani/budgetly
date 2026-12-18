import { Download, Link2, Plus, Search, SearchX, Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { CategoryAvatar } from '../components/ui'
import { useApp } from '../context'
import { sum } from '../lib/analytics'
import { openTransaction } from '../lib/bus'
import { ALL_CATEGORIES } from '../lib/categories'
import { download, fromCSV, toCSV } from '../lib/csv'
import { formatDate, monthKey, monthLabel, toISODate } from '../lib/format'
import { toast } from '../lib/toast'
import type { CategoryId, Transaction } from '../types'

const PAGE = 120

export function Transactions() {
  const { state, t, money, update, today } = useApp()
  const lang = state.settings.lang
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<CategoryId | 'all'>('all')
  const [month, setMonth] = useState<string>('all')
  const [limit, setLimit] = useState(PAGE)
  const fileRef = useRef<HTMLInputElement>(null)

  const months = useMemo(() => [...new Set(state.transactions.map((x) => monthKey(x.date)))].sort().reverse(), [state.transactions])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return state.transactions.filter(
      (x) =>
        (cat === 'all' || x.category === cat) &&
        (month === 'all' || x.date.startsWith(month)) &&
        (!needle || x.merchant.toLowerCase().includes(needle) || (x.note ?? '').toLowerCase().includes(needle)),
    )
  }, [state.transactions, q, cat, month])

  const totals = useMemo(() => {
    const out = sum(filtered.filter((x) => x.kind === 'expense').map((x) => x.amount))
    const inc = sum(filtered.filter((x) => x.kind === 'income').map((x) => x.amount))
    return { out, inc, net: inc - out }
  }, [filtered])

  const groups = useMemo(() => {
    const map = new Map<string, Transaction[]>()
    for (const x of filtered.slice(0, limit)) map.set(x.date, [...(map.get(x.date) ?? []), x])
    return [...map.entries()]
  }, [filtered, limit])

  const todayIso = toISODate(today)
  const yesterdayIso = toISODate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1))
  const dayTitle = (d: string) =>
    d === todayIso ? t('common.today') : d === yesterdayIso ? t('common.yesterday') : formatDate(d, lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

  const onImport = async (file: File) => {
    const text = await file.text()
    const { transactions, skipped } = fromCSV(text)
    update((s) => ({ ...s, transactions: [...transactions, ...s.transactions].sort((a, b) => b.date.localeCompare(a.date)) }))
    toast(t('tx.imported', { n: transactions.length, skipped: skipped ? t('tx.skipped', { n: skipped }) : '' }), transactions.length ? 'success' : 'error')
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('tx.title')}</h1>
          <p>{t('tx.count', { n: state.transactions.length })}</p>
        </div>
        <div className="page-actions">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onImport(f)
              e.target.value = ''
            }}
          />
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> {t('tx.import')}
          </button>
          <button className="btn" onClick={() => download(`budgetly-${todayIso}.csv`, toCSV(filtered))}>
            <Download size={16} /> {t('tx.export')}
          </button>
          <button className="btn btn-primary" onClick={() => openTransaction()}>
            <Plus size={16} /> {t('tx.add')}
          </button>
        </div>
      </div>

      <div className="toolbar">
        <label className="input-affix search">
          <span className="sr-only">{t('common.search')}</span>
          <Search size={16} />
          <input className="input" type="search" placeholder={t('tx.searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label>
          <span className="sr-only">{t('tx.category')}</span>
          <select className="select" value={cat} onChange={(e) => setCat(e.target.value as CategoryId | 'all')}>
            <option value="all">{t('tx.allCategories')}</option>
            {ALL_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {t(`cat.${c.id}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">{t('tx.date')}</span>
          <select className="select" value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="all">{t('tx.allMonths')}</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m, lang, 'long')} {m.slice(0, 4)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="summary-strip">
        <span>
          {t('tx.count', { n: filtered.length })}
        </span>
        <span>
          {t('tx.expense')}: <strong className="num">{money(totals.out)}</strong>
        </span>
        <span>
          {t('tx.income')}: <strong className="num pos">{money(totals.inc)}</strong>
        </span>
        <span>
          {t('tx.net')}: <strong className="num">{money(totals.net, { sign: true })}</strong>
        </span>
      </div>

      <div className="card" style={{ padding: '6px 14px 10px' }}>
        {groups.length === 0 ? (
          <div className="empty">
            <SearchX size={36} />
            {t('tx.empty')}
          </div>
        ) : (
          groups.map(([date, items]) => (
            <section key={date} className="day-group" aria-label={dayTitle(date)}>
              <h2 className="day-label">
                <span>{dayTitle(date)}</span>
                <span className="num">{money(-sum(items.filter((x) => x.kind === 'expense').map((x) => x.amount)))}</span>
              </h2>
              <ul className="list">
                {items.map((tx) => (
                  <li key={tx.id}>
                    <button className="row" onClick={() => openTransaction(tx)}>
                      <CategoryAvatar category={tx.category} />
                      <div className="row-main">
                        <div className="row-title">{tx.merchant}</div>
                        <div className="row-sub">
                          <span>{t(`cat.${tx.category}`)}</span>
                          {tx.accountId && (
                            <span className="badge badge-brand" style={{ padding: '1px 7px' }}>
                              <Link2 size={11} /> {t('tx.linked')}
                            </span>
                          )}
                          {tx.note && <span>· {tx.note}</span>}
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
          ))
        )}
        {filtered.length > limit && (
          <div style={{ display: 'grid', placeItems: 'center', padding: 12 }}>
            <button className="btn" onClick={() => setLimit((l) => l + PAGE)}>
              {t('common.viewAll')} ({filtered.length - limit})
            </button>
          </div>
        )}
      </div>
    </>
  )
}
