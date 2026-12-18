import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppContext } from './context'
import { demoState, emptyState } from './lib/demo'
import { formatJOD, monthKey } from './lib/format'
import { translate, type TKey } from './lib/i18n'
import { generateInsights } from './lib/insights'
import { detectSubscriptions } from './lib/subscriptions'
import type { AppState } from './types'

const STORAGE_KEY = 'budgetly:v1'

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      const base = emptyState()
      // Keep demo data fresh: regenerate it relative to today when a new month starts.
      if (parsed.demo && !parsed.transactions.some((t) => t.date.startsWith(monthKey(new Date())))) {
        const fresh = demoState(new Date())
        return { ...fresh, settings: { ...base.settings, ...parsed.settings }, demoBannerDismissed: parsed.demoBannerDismissed }
      }
      return {
        ...base,
        ...parsed,
        profile: { ...base.profile, ...parsed.profile },
        settings: { ...base.settings, ...parsed.settings, llm: { ...base.settings.llm, ...parsed.settings?.llm } },
      }
    }
  } catch {
    /* corrupted storage: fall through to a fresh demo */
  }
  // First visit: show a full dashboard immediately.
  const lang = navigator.language?.startsWith('ar') ? 'ar' : 'en'
  const s = demoState(new Date())
  return { ...s, settings: { ...s.settings, lang } }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(load)
  const [today] = useState(() => new Date())

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* storage full or disabled: keep working in memory */
    }
  }, [state])

  const { lang, theme } = state.settings
  useEffect(() => {
    const root = document.documentElement
    root.lang = lang
    root.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      root.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1020' : '#f6f7fb')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])

  const update = useCallback((fn: (s: AppState) => AppState) => setState(fn), [])

  const subscriptions = useMemo(
    () => detectSubscriptions(state.transactions, today, state.subscriptionUsage),
    [state.transactions, state.subscriptionUsage, today],
  )
  const insights = useMemo(() => generateInsights(state, today, subscriptions), [state, today, subscriptions])

  const t = useCallback((key: TKey, params?: Record<string, string | number>) => translate(lang, key, params), [lang])
  const money = useCallback((v: number, opts?: { sign?: boolean; compact?: boolean }) => formatJOD(v, lang, opts), [lang])

  const value = useMemo(
    () => ({ state, update, subscriptions, insights, t, money, today }),
    [state, update, subscriptions, insights, t, money, today],
  )
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
