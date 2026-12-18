import { createContext, useContext } from 'react'
import type { TKey } from './lib/i18n'
import type { Insight } from './lib/insights'
import type { Subscription } from './lib/subscriptions'
import type { AppState } from './types'

export interface AppCtx {
  state: AppState
  update: (fn: (s: AppState) => AppState) => void
  subscriptions: Subscription[]
  insights: Insight[]
  t: (key: TKey, params?: Record<string, string | number>) => string
  money: (v: number, opts?: { sign?: boolean; compact?: boolean }) => string
  today: Date
}

export const AppContext = createContext<AppCtx | null>(null)

export function useApp(): AppCtx {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}
