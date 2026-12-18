export type CategoryId =
  | 'food'
  | 'transport'
  | 'fees'
  | 'books'
  | 'subscriptions'
  | 'entertainment'
  | 'shopping'
  | 'bills'
  | 'income'
  | 'other'

export type TxKind = 'expense' | 'income'

export interface Transaction {
  id: string
  /** ISO date, YYYY-MM-DD */
  date: string
  /** Amount in JOD, always positive. `kind` decides the sign. */
  amount: number
  kind: TxKind
  merchant: string
  category: CategoryId
  note?: string
  /** Id of the linked account it came from, if imported. */
  accountId?: string
}

export interface LinkedAccount {
  id: string
  providerId: string
  institutionId: string
  institutionName: string
  type: 'bank' | 'wallet' | 'cliq'
  displayName: string
  mask: string
  balance: number
  linkedAt: string
}

export interface Goal {
  id: string
  name: string
  target: number
  saved: number
  deadline?: string
}

export interface Profile {
  name: string
  university: string
  monthlyIncome: number
  /** Day of month allowance/salary arrives (1-28). */
  incomeDay: number
  startingBalance: number
}

export interface LlmSettings {
  endpoint: string
  model: string
  apiKey: string
}

export type SubscriptionUsage = 'often' | 'rarely'

export type Lang = 'en' | 'ar'
export type Theme = 'light' | 'dark' | 'system'

export interface Settings {
  lang: Lang
  theme: Theme
  llm: LlmSettings
}

export interface AppState {
  version: 1
  onboarded: boolean
  demo: boolean
  demoBannerDismissed: boolean
  profile: Profile
  transactions: Transaction[]
  budgets: Partial<Record<CategoryId, number>>
  goals: Goal[]
  accounts: LinkedAccount[]
  /** User-reported usage per subscription key (normalised merchant). */
  subscriptionUsage: Record<string, SubscriptionUsage>
  settings: Settings
}
