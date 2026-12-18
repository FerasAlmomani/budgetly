import { ArrowLeftRight, Check, FlaskConical, Lock, Search, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useApp } from '../context'
import { addDays, round3, toISODate } from '../lib/format'
import { toast } from '../lib/toast'
import { provider, toLinkedAccount, toTransaction, type Institution, type InstitutionType } from '../providers'
import { Modal, Segmented } from './ui'

type Step = 'choose' | 'consent' | 'login' | 'working' | 'done' | 'error'

const HISTORY_DAYS = 60
const EXPIRES_DAYS = 90

export function LinkAccountFlow({ onClose }: { onClose: () => void }) {
  const { t, update, state } = useApp()
  const lang = state.settings.lang
  const [institutions, setInstitutions] = useState<Institution[]>([])
  const [tab, setTab] = useState<InstitutionType>('bank')
  const [query, setQuery] = useState('')
  const [inst, setInst] = useState<Institution | null>(null)
  const [step, setStep] = useState<Step>('choose')
  const [phase, setPhase] = useState<'connecting' | 'fetching'>('connecting')
  const [username, setUsername] = useState('student.demo')
  const [otp, setOtp] = useState('123456')
  const [alias, setAlias] = useState('LINA.UJ')
  const [imported, setImported] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    provider.listInstitutions().then(setInstitutions)
  }, [])

  const filtered = useMemo(
    () =>
      institutions.filter(
        (i) => i.type === tab && (i.name.toLowerCase().includes(query.toLowerCase()) || i.nameAr.includes(query)),
      ),
    [institutions, tab, query],
  )

  const instName = inst ? (lang === 'ar' ? inst.nameAr : inst.name) : ''

  const connect = async (e: FormEvent) => {
    e.preventDefault()
    if (!inst) return
    setStep('working')
    setPhase('connecting')
    try {
      const consent = await provider.authorize(
        {
          institutionId: inst.id,
          scopes: ['accounts', 'balances', 'transactions'],
          historyDays: HISTORY_DAYS,
          expiresInDays: EXPIRES_DAYS,
          alias: inst.type === 'cliq' ? alias : undefined,
        },
        { username, otp },
      )
      setPhase('fetching')
      const accounts = await provider.fetchAccounts(consent)
      const today = new Date()
      const range = { from: toISODate(addDays(today, -HISTORY_DAYS)), to: toISODate(today) }
      const batches = await Promise.all(accounts.map((a) => provider.fetchTransactions(consent, a.id, range)))
      const txs = batches.flat().map(toTransaction)
      const known0 = new Set(state.transactions.map((x) => x.id))
      const added = txs.filter((x) => !known0.has(x.id)).length
      update((s) => {
        const existing = new Set(s.transactions.map((x) => x.id))
        const fresh = txs.filter((x) => !existing.has(x.id))
        // Keep the overall balance consistent: the linked account contributes its real balance,
        // not the sum of its (partial) history.
        const net = round3(fresh.reduce((a, x) => a + (x.kind === 'income' ? x.amount : -x.amount), 0))
        const known = new Set(s.accounts.map((a) => a.id))
        const newAccounts = accounts.filter((a) => !known.has(a.id))
        const balanceAdj = round3(newAccounts.reduce((a, x) => a + x.balance, 0) - net)
        return {
          ...s,
          profile: { ...s.profile, startingBalance: round3(s.profile.startingBalance + balanceAdj) },
          accounts: [...s.accounts, ...newAccounts.map((a) => toLinkedAccount(a, inst, provider.id))],
          transactions: [...fresh, ...s.transactions].sort((a, b) => b.date.localeCompare(a.date)),
        }
      })
      setImported(added)
      setStep('done')
      toast(t('acc.success', { inst: instName }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setStep('error')
    }
  }

  const sandbox = (
    <div className="note">
      <FlaskConical size={16} />
      <span>
        <strong>{t('acc.sandbox')}.</strong> {t('acc.sandboxHint')}
      </span>
    </div>
  )

  return (
    <Modal
      title={
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {step === 'choose' ? t('acc.chooseTitle') : step === 'login' ? t('acc.loginTitle', { inst: instName }) : t('acc.link')}
          <span className="sandbox-pill">
            <FlaskConical size={13} /> {t('acc.sandbox')}
          </span>
        </span>
      }
      onClose={onClose}
    >
      {step === 'choose' && (
        <>
          <Segmented
            full
            label={t('acc.chooseTitle')}
            value={tab}
            onChange={setTab}
            options={[
              { value: 'bank', label: t('acc.tab.bank') },
              { value: 'wallet', label: t('acc.tab.wallet') },
              { value: 'cliq', label: t('acc.tab.cliq') },
            ]}
          />
          <label className="input-affix">
            <span className="sr-only">{t('common.search')}</span>
            <Search size={16} />
            <input className="input" placeholder={t('common.search')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="inst-grid">
            {filtered.map((i) => (
              <button
                key={i.id}
                className="inst"
                onClick={() => {
                  setInst(i)
                  setStep('consent')
                }}
              >
                <span className="avatar" style={{ background: i.color }}>
                  {i.initials}
                </span>
                <span>{lang === 'ar' ? i.nameAr : i.name}</span>
              </button>
            ))}
            {!institutions.length && <div className="spinner" style={{ margin: '20px auto' }} />}
          </div>
          {sandbox}
        </>
      )}

      {step === 'consent' && inst && (
        <>
          <div className="consent-head" aria-hidden="true">
            <span className="avatar" style={{ background: 'var(--hero)', color: '#fff' }}>
              B
            </span>
            <span className="consent-link">
              <ArrowLeftRight size={18} />
            </span>
            <span className="avatar" style={{ background: inst.color, color: '#fff' }}>
              {inst.initials}
            </span>
          </div>
          <h3 style={{ textAlign: 'center', fontSize: 17 }}>{t('acc.consentTitle', { inst: instName })}</h3>
          <div>
            <p className="muted" style={{ fontSize: 13.5 }}>
              {t('acc.consentScopes')}
            </p>
            <ul className="check-list">
              <li>
                <Check size={16} /> {t('acc.scope.accounts')}
              </li>
              <li>
                <Check size={16} /> {t('acc.scope.balances')}
              </li>
              <li>
                <Check size={16} /> {t('acc.scope.transactions', { n: HISTORY_DAYS })}
              </li>
            </ul>
            <div className="note">
              <ShieldCheck size={16} />
              <span>
                {t('acc.consentNoPay')} {t('acc.consentExpiry', { n: EXPIRES_DAYS })}
              </span>
            </div>
          </div>
          {sandbox}
          <div className="modal-foot" style={{ padding: 0 }}>
            <button className="btn" onClick={() => setStep('choose')}>
              {t('common.back')}
            </button>
            <button className="btn btn-primary" onClick={() => setStep('login')}>
              <Lock size={16} /> {t('acc.allow')}
            </button>
          </div>
        </>
      )}

      {step === 'login' && inst && (
        <form className="stack" onSubmit={connect}>
          {inst.type === 'cliq' ? (
            <label className="field">
              <span>{t('acc.alias')}</span>
              <input className="input" value={alias} onChange={(e) => setAlias(e.target.value)} required />
            </label>
          ) : null}
          <label className="field">
            <span>{t('acc.username')}</span>
            <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" required />
          </label>
          <label className="field">
            <span>{t('acc.otp')}</span>
            <input
              className="input num"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              required
            />
            <small>{t('acc.otpHint')}</small>
          </label>
          {sandbox}
          <div className="modal-foot" style={{ padding: 0 }}>
            <button type="button" className="btn" onClick={() => setStep('consent')}>
              {t('common.back')}
            </button>
            <button type="submit" className="btn btn-primary">
              {t('common.continue')}
            </button>
          </div>
        </form>
      )}

      {step === 'working' && (
        <div className="center-state" aria-live="polite">
          <div className="spinner" />
          <strong>{phase === 'connecting' ? t('acc.connecting') : t('acc.fetching')}</strong>
          <span className="muted">{instName}</span>
        </div>
      )}

      {step === 'done' && (
        <div className="center-state">
          <div className="success-icon">
            <Check size={30} strokeWidth={3} />
          </div>
          <h3>{t('acc.success', { inst: instName })}</h3>
          <p className="muted">{t('acc.successDetail', { n: imported })}</p>
          <button className="btn btn-primary" onClick={onClose}>
            {t('common.done')}
          </button>
        </div>
      )}

      {step === 'error' && (
        <div className="center-state">
          <p>{t('acc.error', { error })}</p>
          <button className="btn" onClick={() => setStep('login')}>
            {t('common.back')}
          </button>
        </div>
      )}
    </Modal>
  )
}
