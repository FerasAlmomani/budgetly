import { Database, Download, Eye, EyeOff, Info, Palette, Sparkles, Trash2, Upload, User } from 'lucide-react'
import { useRef, useState } from 'react'
import { Segmented } from '../components/ui'
import { useApp } from '../context'
import { download } from '../lib/csv'
import { demoState, emptyState } from '../lib/demo'
import { toISODate } from '../lib/format'
import { UNIVERSITIES } from '../lib/i18n'
import { toast } from '../lib/toast'
import type { AppState, Lang, Profile, Theme } from '../types'

export function Settings() {
  const { state, t, update } = useApp()
  const [showKey, setShowKey] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const lang = state.settings.lang

  const setProfile = <K extends keyof Profile>(k: K, v: Profile[K]) => update((s) => ({ ...s, profile: { ...s.profile, [k]: v } }))
  const setLlm = (k: keyof AppState['settings']['llm'], v: string) =>
    update((s) => ({ ...s, settings: { ...s.settings, llm: { ...s.settings.llm, [k]: v } } }))

  const exportJson = () => {
    // The API key is deliberately left out of backups.
    const data = { ...state, settings: { ...state.settings, llm: { ...state.settings.llm, apiKey: '' } } }
    download(`budgetly-backup-${toISODate(new Date())}.json`, JSON.stringify(data, null, 2), 'application/json')
  }

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as AppState
      if (!Array.isArray(parsed.transactions)) throw new Error('invalid')
      update((s) => ({ ...emptyState(), ...parsed, settings: { ...s.settings, ...parsed.settings, llm: s.settings.llm } }))
      toast(t('set.saved'))
    } catch {
      toast('Invalid backup file', 'error')
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('set.title')}</h1>
        </div>
      </div>

      <div className="settings-grid">
        <section className="card stack">
          <h2 className="card-head" style={{ margin: 0, justifyContent: 'flex-start', gap: 8, fontSize: 15.5 }}>
            <User size={18} /> {t('set.profile')}
          </h2>
          <label className="field">
            <span>{t('set.name')}</span>
            <input className="input" value={state.profile.name} onChange={(e) => setProfile('name', e.target.value)} />
          </label>
          <label className="field">
            <span>{t('set.university')}</span>
            <select className="select" value={state.profile.university} onChange={(e) => setProfile('university', e.target.value)}>
              <option value="">—</option>
              {UNIVERSITIES.map((u) => (
                <option key={u.en} value={u.en}>
                  {lang === 'ar' ? u.ar : u.en}
                </option>
              ))}
              <option value="Other">{t('onb.otherUni')}</option>
            </select>
          </label>
          <div className="grid-2">
            <label className="field">
              <span>{t('set.income')}</span>
              <input
                className="input num"
                type="number"
                min={0}
                step="any"
                value={state.profile.monthlyIncome || ''}
                onChange={(e) => setProfile('monthlyIncome', Number(e.target.value) || 0)}
              />
            </label>
            <label className="field">
              <span>{t('set.incomeDay')}</span>
              <input
                className="input num"
                type="number"
                min={1}
                max={28}
                value={state.profile.incomeDay}
                onChange={(e) => setProfile('incomeDay', Math.min(28, Math.max(1, Number(e.target.value) || 1)))}
              />
            </label>
          </div>
          <label className="field">
            <span>{t('set.balance')}</span>
            <input
              className="input num"
              type="number"
              step="any"
              value={state.profile.startingBalance}
              onChange={(e) => setProfile('startingBalance', Number(e.target.value) || 0)}
            />
          </label>
        </section>

        <div className="stack" style={{ gap: 16 }}>
          <section className="card stack">
            <h2 className="card-head" style={{ margin: 0, justifyContent: 'flex-start', gap: 8, fontSize: 15.5 }}>
              <Palette size={18} /> {t('set.appearance')}
            </h2>
            <div className="setting-row">
              <span className="field-label">{t('set.language')}</span>
              <Segmented<Lang>
                label={t('set.language')}
                value={lang}
                onChange={(v) => update((s) => ({ ...s, settings: { ...s.settings, lang: v } }))}
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'ar', label: 'العربية' },
                ]}
              />
            </div>
            <div className="setting-row">
              <span className="field-label">{t('set.theme')}</span>
              <Segmented<Theme>
                label={t('set.theme')}
                value={state.settings.theme}
                onChange={(v) => update((s) => ({ ...s, settings: { ...s.settings, theme: v } }))}
                options={[
                  { value: 'light', label: t('set.theme.light') },
                  { value: 'dark', label: t('set.theme.dark') },
                  { value: 'system', label: t('set.theme.system') },
                ]}
              />
            </div>
          </section>

          <section className="card stack">
            <h2 className="card-head" style={{ margin: 0, justifyContent: 'flex-start', gap: 8, fontSize: 15.5 }}>
              <Sparkles size={18} /> {t('set.llm')}
            </h2>
            <p className="muted" style={{ fontSize: 13 }}>
              {t('set.llmHint')}
            </p>
            <label className="field">
              <span>{t('set.endpoint')}</span>
              <input className="input" dir="ltr" value={state.settings.llm.endpoint} onChange={(e) => setLlm('endpoint', e.target.value)} />
            </label>
            <div className="grid-2">
              <label className="field">
                <span>{t('set.model')}</span>
                <input className="input" dir="ltr" value={state.settings.llm.model} onChange={(e) => setLlm('model', e.target.value)} />
              </label>
              <label className="field">
                <span>{t('set.apiKey')}</span>
                <span style={{ position: 'relative', display: 'block' }}>
                  <input
                    className="input"
                    dir="ltr"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="sk-…"
                    value={state.settings.llm.apiKey}
                    onChange={(e) => setLlm('apiKey', e.target.value.trim())}
                    style={{ paddingInlineEnd: 40 }}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    style={{ position: 'absolute', insetInlineEnd: 4, top: 5 }}
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? 'Hide key' : 'Show key'}
                  >
                    {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </span>
              </label>
            </div>
            {state.settings.llm.apiKey && (
              <button className="btn btn-sm btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setLlm('apiKey', '')}>
                <Trash2 size={14} /> {t('set.clearKey')}
              </button>
            )}
          </section>
        </div>

        <section className="card stack">
          <h2 className="card-head" style={{ margin: 0, justifyContent: 'flex-start', gap: 8, fontSize: 15.5 }}>
            <Database size={18} /> {t('set.data')}
          </h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn"
              onClick={() => {
                if (state.transactions.length && !state.demo && !confirm(t('set.demoConfirm'))) return
                update((s) => ({ ...demoState(new Date(), s), settings: s.settings }))
                toast(t('set.saved'))
              }}
            >
              <Sparkles size={16} /> {t('set.loadDemo')}
            </button>
            <button className="btn" onClick={exportJson}>
              <Download size={16} /> {t('set.exportJson')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) importJson(f)
                e.target.value = ''
              }}
            />
            <button className="btn" onClick={() => fileRef.current?.click()}>
              <Upload size={16} /> {t('set.importJson')}
            </button>
            <button
              className="btn btn-danger"
              onClick={() => {
                if (!confirm(t('set.resetConfirm'))) return
                update((s) => ({ ...emptyState(), settings: { ...s.settings, llm: { ...s.settings.llm, apiKey: '' } } }))
              }}
            >
              <Trash2 size={16} /> {t('set.reset')}
            </button>
          </div>
        </section>

        <section className="card stack">
          <h2 className="card-head" style={{ margin: 0, justifyContent: 'flex-start', gap: 8, fontSize: 15.5 }}>
            <Info size={18} /> {t('set.about')}
          </h2>
          <p className="muted" style={{ fontSize: 14 }}>
            {t('set.aboutText')}
          </p>
          <a href="https://github.com/FerasAlmomani/budgetly" target="_blank" rel="noreferrer" style={{ fontWeight: 600, fontSize: 14 }}>
            github.com/FerasAlmomani/budgetly
          </a>
        </section>
      </div>
    </>
  )
}
