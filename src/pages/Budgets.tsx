import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CategoryAvatar, Modal, Progress } from '../components/ui'
import { useApp } from '../context'
import { byCategory, inMonth, sum, budgetTone } from '../lib/analytics'
import { EXPENSE_CATEGORIES } from '../lib/categories'
import { formatDate, monthKey, round3, uid } from '../lib/format'
import type { CategoryId, Goal } from '../types'

export function Budgets() {
  const { state, t, money, update, today } = useApp()
  const spent = byCategory(inMonth(state.transactions, monthKey(today)))
  const [goalForm, setGoalForm] = useState<{ goal?: Goal } | null>(null)
  const [contribute, setContribute] = useState<Goal | null>(null)
  const total = sum(Object.values(state.budgets).filter((v): v is number => typeof v === 'number'))
  const totalSpent = sum(EXPENSE_CATEGORIES.filter((c) => state.budgets[c.id]).map((c) => spent[c.id] ?? 0))

  const setBudget = (cat: CategoryId, raw: string) => {
    const v = Number(raw)
    update((s) => {
      const budgets = { ...s.budgets }
      if (!raw || !Number.isFinite(v) || v <= 0) delete budgets[cat]
      else budgets[cat] = round3(v)
      return { ...s, budgets }
    })
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('bud.title')}</h1>
          <p>{t('bud.subtitle')}</p>
        </div>
      </div>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <h2>{t('bud.total')}</h2>
          <span className="num" style={{ fontWeight: 700 }}>
            {money(totalSpent)} <span className="muted">/ {money(total)}</span>
          </span>
        </div>
        <Progress value={totalSpent} max={total} tone={budgetTone(totalSpent, total)} label={t('bud.total')} />
      </section>

      <div className="budget-list">
        {EXPENSE_CATEGORIES.map((c) => {
          const limit = state.budgets[c.id] ?? 0
          const s = spent[c.id] ?? 0
          const tone = budgetTone(s, limit)
          return (
            <div key={c.id} className="budget-item">
              <header>
                <CategoryAvatar category={c.id} size={36} />
                <strong>{t(`cat.${c.id}`)}</strong>
                <label style={{ marginInlineStart: 'auto' }}>
                  <span className="sr-only">
                    {t('bud.limit')} {t(`cat.${c.id}`)}
                  </span>
                  <input
                    key={`${c.id}-${limit}`}
                    className="input num"
                    type="number"
                    min={0}
                    step={5}
                    inputMode="decimal"
                    placeholder={t('bud.noLimit')}
                    defaultValue={limit || ''}
                    onBlur={(e) => setBudget(c.id, e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                    style={{ width: 108, height: 36, textAlign: 'end' }}
                  />
                </label>
              </header>
              {limit > 0 ? (
                <>
                  <Progress value={s} max={limit} tone={tone} label={t(`cat.${c.id}`)} />
                  <div className="budget-meta">
                    <span className="num">{money(s)}</span>
                    <span className={tone === 'over' ? 'badge badge-rose' : tone === 'warn' ? 'badge badge-amber' : 'num'}>
                      {s > limit ? t('bud.over', { amount: money(s - limit) }) : t('bud.left', { amount: money(limit - s) })}
                    </span>
                  </div>
                </>
              ) : (
                <div className="budget-meta">
                  <span className="num">{money(s)}</span>
                  <span>{t('bud.noLimit')}</span>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="page-head" style={{ marginTop: 32 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 750 }}>{t('bud.goals')}</h2>
        </div>
        <button className="btn btn-primary" onClick={() => setGoalForm({})}>
          <Plus size={16} /> {t('bud.addGoal')}
        </button>
      </div>
      <div className="sub-grid">
        {state.goals.map((g) => {
          const pct = Math.min(100, Math.round((g.saved / g.target) * 100))
          const done = g.saved >= g.target
          return (
            <article key={g.id} className="card goal-card">
              <div className="goal-ring">
                <div className={`ring num ${done ? 'done' : ''}`} style={{ ['--p' as string]: pct }} data-label={`${pct}%`} aria-hidden="true" />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 style={{ fontSize: 16 }}>{g.name}</h3>
                  <p className="muted num" style={{ fontSize: 13.5, marginTop: 4 }}>
                    {money(g.saved)} / {money(g.target)}
                  </p>
                  {done ? (
                    <span className="badge badge-mint" style={{ marginTop: 6 }}>
                      {t('bud.reached')}
                    </span>
                  ) : (
                    g.deadline && (
                      <p className="muted" style={{ fontSize: 12.5 }}>
                        {t('bud.by', { date: formatDate(g.deadline, state.settings.lang, { month: 'long', year: 'numeric' }) })}
                      </p>
                    )
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-sm" onClick={() => setContribute(g)} disabled={done}>
                  <PlusCircle size={15} /> {t('bud.contribute')}
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => setGoalForm({ goal: g })} aria-label={`${t('common.edit')} ${g.name}`}>
                  <Pencil size={15} /> {t('common.edit')}
                </button>
              </div>
            </article>
          )
        })}
      </div>

      {goalForm && <GoalForm goal={goalForm.goal} onClose={() => setGoalForm(null)} />}
      {contribute && <ContributeForm goal={contribute} onClose={() => setContribute(null)} />}
    </>
  )
}

function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const { t, update } = useApp()
  const [name, setName] = useState(goal?.name ?? '')
  const [target, setTarget] = useState(goal ? String(goal.target) : '')
  const [saved, setSaved] = useState(goal ? String(goal.saved) : '0')
  const [deadline, setDeadline] = useState(goal?.deadline ?? '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const g: Goal = {
      id: goal?.id ?? uid('goal'),
      name: name.trim() || t('dash.goal'),
      target: round3(Math.max(1, Number(target) || 0)),
      saved: round3(Math.max(0, Number(saved) || 0)),
      deadline: deadline || undefined,
    }
    update((s) => ({ ...s, goals: goal ? s.goals.map((x) => (x.id === g.id ? g : x)) : [...s.goals, g] }))
    onClose()
  }

  return (
    <Modal
      title={goal ? t('bud.editGoal') : t('bud.addGoal')}
      onClose={onClose}
      footer={
        <>
          {goal && (
            <button
              className="btn btn-danger"
              onClick={() => {
                update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== goal.id) }))
                onClose()
              }}
            >
              <Trash2 size={16} /> {t('common.delete')}
            </button>
          )}
          <span className="spacer" />
          <button className="btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary" type="submit" form="goal-form">
            {t('common.save')}
          </button>
        </>
      }
    >
      <form id="goal-form" className="stack" onSubmit={submit}>
        <label className="field">
          <span>{t('bud.goalName')}</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>{t('bud.goalTarget')}</span>
            <input className="input num" type="number" min={1} step="any" value={target} onChange={(e) => setTarget(e.target.value)} required />
          </label>
          <label className="field">
            <span>{t('bud.goalSaved')}</span>
            <input className="input num" type="number" min={0} step="any" value={saved} onChange={(e) => setSaved(e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>
            {t('bud.goalDeadline')} <small>({t('common.optional')})</small>
          </span>
          <input className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
      </form>
    </Modal>
  )
}

function ContributeForm({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const { t, update } = useApp()
  const [amount, setAmount] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = Number(amount)
    if (!Number.isFinite(v) || v <= 0) return
    update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === goal.id ? { ...g, saved: round3(g.saved + v) } : g)) }))
    onClose()
  }
  return (
    <Modal
      title={`${t('bud.contribute')} · ${goal.name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary" type="submit" form="contrib-form">
            {t('common.add')}
          </button>
        </>
      }
    >
      <form id="contrib-form" onSubmit={submit}>
        <label className="field">
          <span>{t('bud.contributeAmount')}</span>
          <input className="input amount-input num" type="number" min={0.001} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </label>
      </form>
    </Modal>
  )
}
