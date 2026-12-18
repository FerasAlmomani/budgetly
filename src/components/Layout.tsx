import {
  Landmark,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Moon,
  Plus,
  Repeat,
  Settings as SettingsIcon,
  Sparkles,
  Sun,
  Target,
  WalletCards,
  ArrowRightLeft,
  Languages,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useApp } from '../context'
import { openTransaction, onOpenTransaction } from '../lib/bus'
import { emptyState } from '../lib/demo'
import type { TKey } from '../lib/i18n'
import { navigate, type Route } from '../lib/router'
import { isCancelCandidate } from '../lib/subscriptions'
import type { Transaction } from '../types'
import { TransactionForm } from './TransactionForm'
import { Modal } from './ui'

const NAV: { route: Route; icon: LucideIcon; key: TKey }[] = [
  { route: 'dashboard', icon: LayoutDashboard, key: 'nav.dashboard' },
  { route: 'transactions', icon: ArrowRightLeft, key: 'nav.transactions' },
  { route: 'subscriptions', icon: Repeat, key: 'nav.subscriptions' },
  { route: 'budgets', icon: Target, key: 'nav.budgets' },
  { route: 'insights', icon: Lightbulb, key: 'nav.insights' },
  { route: 'accounts', icon: Landmark, key: 'nav.accounts' },
  { route: 'settings', icon: SettingsIcon, key: 'nav.settings' },
]

const MOBILE: Route[] = ['dashboard', 'transactions', 'insights', 'budgets']

export function BrandMark({ size = 20 }: { size?: number }) {
  return (
    <span className="brand-mark" aria-hidden="true">
      <WalletCards size={size} strokeWidth={2.2} />
    </span>
  )
}

export function Layout({ route, children }: { route: Route; children: ReactNode }) {
  const { t, state, update, subscriptions } = useApp()
  const [txForm, setTxForm] = useState<{ open: boolean; tx?: Transaction }>({ open: false })
  const [more, setMore] = useState(false)
  const flagged = subscriptions.filter(isCancelCandidate).length
  const theme = state.settings.theme
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => onOpenTransaction((tx) => setTxForm({ open: true, tx })), [])

  const toggleTheme = () => update((s) => ({ ...s, settings: { ...s.settings, theme: dark ? 'light' : 'dark' } }))
  const toggleLang = () => update((s) => ({ ...s, settings: { ...s.settings, lang: s.settings.lang === 'ar' ? 'en' : 'ar' } }))

  const link = (r: Route, Icon: LucideIcon, key: TKey, extra?: ReactNode) => (
    <a key={r} href={`#/${r}`} className="nav-link" aria-current={route === r ? 'page' : undefined}>
      <Icon size={19} strokeWidth={2} />
      <span>{t(key)}</span>
      {extra}
    </a>
  )

  return (
    <div className="app">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Main">
        <a className="brand" href="#/dashboard">
          <BrandMark />
          <span>
            <span className="brand-name">{t('appName')}</span>
            <span className="brand-tag">{t('tagline')}</span>
          </span>
        </a>
        <nav aria-label="Primary" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV.map((n) =>
            link(n.route, n.icon, n.key, n.route === 'subscriptions' && flagged ? <span className="count">{flagged}</span> : undefined),
          )}
        </nav>
        <div className="sidebar-foot">
          <button className="btn btn-primary btn-block" onClick={() => openTransaction()}>
            <Plus size={18} /> {t('tx.add')}
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-block" onClick={toggleLang} aria-label={t('set.language')}>
              <Languages size={16} /> {state.settings.lang === 'ar' ? 'English' : 'العربية'}
            </button>
            <button className="btn btn-icon" onClick={toggleTheme} aria-label={t('set.theme')}>
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
          <div className="hackathon-chip">
            <strong>
              <Sparkles size={12} style={{ verticalAlign: -1 }} /> FinTech Rally 2025
            </strong>
            JoPACC · JOIN Fincubator
          </div>
        </div>
      </aside>

      <header className="topbar">
        <a className="brand" href="#/dashboard">
          <BrandMark size={18} />
          <span className="brand-name">{t('appName')}</span>
        </a>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn btn-sm" onClick={toggleLang} aria-label={t('set.language')}>
            {state.settings.lang === 'ar' ? 'EN' : 'ع'}
          </button>
          <button className="btn btn-icon btn-sm" onClick={toggleTheme} aria-label={t('set.theme')}>
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      <main id="main" className="main" tabIndex={-1}>
        {state.demo && !state.demoBannerDismissed && (
          <div className="banner" role="note">
            <Sparkles size={20} />
            <p>{t('demo.banner')}</p>
            <div className="actions">
              <button
                className="btn btn-sm btn-primary"
                onClick={() => update((s) => ({ ...emptyState(), settings: s.settings }))}
              >
                {t('demo.start')}
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => update((s) => ({ ...s, demoBannerDismissed: true }))}>
                {t('demo.dismiss')}
              </button>
            </div>
          </div>
        )}
        <div className="page" key={route}>
          {children}
        </div>
      </main>

      <button className="fab" onClick={() => openTransaction()} aria-label={t('tx.add')}>
        <Plus size={24} strokeWidth={2.4} />
      </button>

      <nav className="bottom-nav" aria-label="Primary mobile">
        {MOBILE.map((r) => {
          const n = NAV.find((x) => x.route === r)!
          const Icon = n.icon
          return (
            <a key={r} href={`#/${r}`} aria-current={route === r ? 'page' : undefined}>
              <Icon size={20} />
              {r === 'dashboard' ? t('nav.home') : t(n.key).split(' ')[0]}
            </a>
          )
        })}
        <button onClick={() => setMore(true)} aria-current={['subscriptions', 'accounts', 'settings'].includes(route) ? 'page' : undefined}>
          <Menu size={20} />
          {t('nav.more')}
        </button>
      </nav>

      {more && (
        <Modal title={t('nav.more')} onClose={() => setMore(false)}>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {NAV.filter((n) => !MOBILE.includes(n.route)).map((n) => (
              <button
                key={n.route}
                className="nav-link"
                style={{ border: 0, background: route === n.route ? 'var(--brand-soft)' : 'none', cursor: 'pointer', fontSize: 15 }}
                onClick={() => {
                  setMore(false)
                  navigate(n.route)
                }}
              >
                <n.icon size={20} />
                <span>{t(n.key)}</span>
                {n.route === 'subscriptions' && flagged ? <span className="count">{flagged}</span> : null}
              </button>
            ))}
          </nav>
        </Modal>
      )}

      {txForm.open && <TransactionForm initial={txForm.tx} onClose={() => setTxForm({ open: false })} />}
    </div>
  )
}
