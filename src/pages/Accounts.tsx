import { Building2, FlaskConical, Link2, Plug, Unlink } from 'lucide-react'
import { useState } from 'react'
import { LinkAccountFlow } from '../components/LinkAccountFlow'
import { useApp } from '../context'
import { formatDate, round3 } from '../lib/format'
import { toast } from '../lib/toast'

const COLORS: Record<string, string> = {
  'arab-bank': '#0b5c3b',
  'housing-bank': '#c8102e',
  jib: '#00704a',
  etihad: '#1f3a93',
  cab: '#004b87',
  capital: '#6d2077',
  jkb: '#0072bc',
  'orange-money': '#ff7900',
  'zain-cash': '#00a7a2',
  dinarak: '#1d4ed8',
  'umniah-wallet': '#8bc53f',
  cliq: '#5b21b6',
}

export function Accounts() {
  const { state, t, money, update } = useApp()
  const [linking, setLinking] = useState(false)

  const unlink = (id: string) => {
    update((s) => {
      const acc = s.accounts.find((a) => a.id === id)
      const removed = s.transactions.filter((x) => x.accountId === id)
      const net = removed.reduce((a, x) => a + (x.kind === 'income' ? x.amount : -x.amount), 0)
      return {
        ...s,
        accounts: s.accounts.filter((a) => a.id !== id),
        transactions: s.transactions.filter((x) => x.accountId !== id),
        profile: { ...s.profile, startingBalance: round3(s.profile.startingBalance - (acc?.balance ?? 0) + net) },
      }
    })
    toast(t('acc.unlink'), 'info')
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('acc.title')}</h1>
          <p>{t('acc.subtitle')}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setLinking(true)}>
          <Link2 size={16} /> {t('acc.link')}
        </button>
      </div>

      <div className="note" style={{ marginBottom: 16 }}>
        <FlaskConical size={16} />
        <span>
          <strong>{t('acc.sandbox')}.</strong> {t('acc.sandboxHint')}
        </span>
      </div>

      {state.accounts.length === 0 ? (
        <div className="card empty">
          <Plug size={40} />
          <p>{t('acc.empty')}</p>
          <button className="btn btn-primary" onClick={() => setLinking(true)}>
            <Link2 size={16} /> {t('acc.link')}
          </button>
        </div>
      ) : (
        <div className="sub-grid">
          {state.accounts.map((a) => (
            <article key={a.id} className="card account-card">
              <span className="avatar" style={{ background: COLORS[a.institutionId] ?? 'var(--brand)', width: 46, height: 46 }}>
                <Building2 size={20} />
              </span>
              <div className="row-main">
                <div className="row-title">{a.institutionName}</div>
                <div className="row-sub">{a.displayName}</div>
                <div className="row-sub num">•••• {a.mask}</div>
                <div className="row-sub">{t('acc.linkedOn', { date: formatDate(a.linkedAt.slice(0, 10), state.settings.lang) })}</div>
              </div>
              <div style={{ textAlign: 'end' }}>
                <div className="num" style={{ fontWeight: 750, fontSize: 17 }}>
                  {money(a.balance)}
                </div>
                <button className="btn btn-sm btn-ghost btn-danger" onClick={() => unlink(a.id)}>
                  <Unlink size={14} /> {t('acc.unlink')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {linking && <LinkAccountFlow onClose={() => setLinking(false)} />}
    </>
  )
}
