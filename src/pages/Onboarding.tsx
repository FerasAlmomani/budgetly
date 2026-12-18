import { ArrowLeft, ArrowRight, Check, GraduationCap, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { BrandMark } from '../components/Layout'
import { Segmented } from '../components/ui'
import { useApp } from '../context'
import { demoState } from '../lib/demo'
import { round3 } from '../lib/format'
import { UNIVERSITIES } from '../lib/i18n'
import type { Lang } from '../types'

export function Onboarding() {
  const { t, state, update } = useApp()
  const lang = state.settings.lang
  const [step, setStep] = useState(1)
  const [name, setName] = useState('')
  const [uni, setUni] = useState('')
  const [income, setIncome] = useState('300')
  const [day, setDay] = useState('1')
  const [balance, setBalance] = useState('100')
  const [goalName, setGoalName] = useState('')
  const [goalTarget, setGoalTarget] = useState('500')

  const finish = () => {
    const monthly = Number(income) || 0
    update((s) => ({
      ...s,
      onboarded: true,
      demo: false,
      profile: {
        name: name.trim(),
        university: uni,
        monthlyIncome: round3(monthly),
        incomeDay: Math.min(28, Math.max(1, Number(day) || 1)),
        startingBalance: round3(Number(balance) || 0),
      },
      // Sensible starter budgets: a typical student split of the monthly income.
      budgets:
        monthly > 0
          ? {
              food: round3(monthly * 0.3),
              transport: round3(monthly * 0.12),
              subscriptions: round3(monthly * 0.05),
              shopping: round3(monthly * 0.12),
              entertainment: round3(monthly * 0.08),
              bills: round3(monthly * 0.08),
            }
          : {},
      goals: goalName.trim() ? [{ id: 'goal_1', name: goalName.trim(), target: round3(Number(goalTarget) || 0), saved: 0 }] : [],
    }))
  }

  const Back = lang === 'ar' ? ArrowRight : ArrowLeft
  const Next = lang === 'ar' ? ArrowLeft : ArrowRight

  return (
    <div className="onb">
      <aside className="onb-art">
        <span className="orb" style={{ width: 420, height: 420, insetInlineEnd: -140, top: -120 }} />
        <span className="orb" style={{ width: 300, height: 300, insetInlineStart: -100, bottom: -80 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, position: 'relative' }}>
          <BrandMark />
          <strong style={{ fontSize: 20 }}>{t('appName')}</strong>
        </div>
        <div style={{ position: 'relative' }}>
          <h1>{t('onb.welcome')}</h1>
          <p>{t('onb.welcomeText')}</p>
        </div>
        <p className="hide-sm" style={{ position: 'relative', fontSize: 13, opacity: 0.75 }}>
          FinTech Rally 2025 · JoPACC · JOIN Fincubator
        </p>
      </aside>

      <main className="onb-form">
        <div className="onb-card" key={step}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>
              {t('onb.step', { n: step })}
            </span>
            <Segmented<Lang>
              label={t('set.language')}
              value={lang}
              onChange={(v) => update((s) => ({ ...s, settings: { ...s.settings, lang: v } }))}
              options={[
                { value: 'en', label: 'EN' },
                { value: 'ar', label: 'ع' },
              ]}
            />
          </div>
          <div className="steps" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span key={n} className={n <= step ? 'on' : ''} />
            ))}
          </div>

          {step === 1 && (
            <>
              <h2>{t('onb.uniTitle')}</h2>
              <label className="field">
                <span>{t('set.name')}</span>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
              </label>
              <div className="uni-list" role="group" aria-label={t('set.university')}>
                {[...UNIVERSITIES, { en: 'Other', ar: t('onb.otherUni') }].map((u) => (
                  <button key={u.en} type="button" aria-pressed={uni === u.en} onClick={() => setUni(u.en)}>
                    {uni === u.en ? <Check size={16} /> : <GraduationCap size={16} />}
                    {lang === 'ar' ? u.ar : u.en}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h2>{t('onb.incomeTitle')}</h2>
                <p className="muted" style={{ marginTop: 6 }}>
                  {t('onb.incomeText')}
                </p>
              </div>
              <label className="field">
                <span>{t('set.income')}</span>
                <input className="input amount-input num" type="number" min={0} step="any" value={income} onChange={(e) => setIncome(e.target.value)} />
              </label>
              <div className="grid-2">
                <label className="field">
                  <span>{t('set.incomeDay')}</span>
                  <input className="input num" type="number" min={1} max={28} value={day} onChange={(e) => setDay(e.target.value)} />
                </label>
                <label className="field">
                  <span>{t('set.balance')}</span>
                  <input className="input num" type="number" step="any" value={balance} onChange={(e) => setBalance(e.target.value)} />
                </label>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <h2>{t('onb.goalTitle')}</h2>
                <p className="muted" style={{ marginTop: 6 }}>
                  {t('onb.goalText')}
                </p>
              </div>
              <label className="field">
                <span>{t('bud.goalName')}</span>
                <input className="input" value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="New laptop" />
              </label>
              <label className="field">
                <span>{t('bud.goalTarget')}</span>
                <input className="input num" type="number" min={1} step="any" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} />
              </label>
            </>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            {step > 1 && (
              <button className="btn" onClick={() => setStep(step - 1)}>
                <Back size={16} /> {t('common.back')}
              </button>
            )}
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => (step < 3 ? setStep(step + 1) : finish())}>
              {step < 3 ? t('common.continue') : t('onb.finish')} <Next size={16} />
            </button>
          </div>
          <button className="btn btn-ghost" onClick={() => update((s) => ({ ...demoState(new Date(), s), settings: s.settings }))}>
            <Sparkles size={16} /> {t('onb.skipDemo')}
          </button>
        </div>
      </main>
    </div>
  )
}
