import { guessCategory } from '../lib/categories'
import type { LinkedAccount, Transaction } from '../types'
import { createMockProvider } from './mockProvider'
import type { FinanceProvider, Institution, ProviderAccount, ProviderTransaction } from './types'

export type * from './types'

/**
 * The active provider. Swap this for a real implementation of `FinanceProvider`
 * (for example one backed by a bank's Open Finance API through a small server
 * that holds the client credentials) without touching the UI.
 */
export const provider: FinanceProvider = createMockProvider()

export function toTransaction(tx: ProviderTransaction): Transaction {
  const kind = tx.amount >= 0 ? 'income' : 'expense'
  return {
    id: `ob_${tx.id}`,
    date: tx.bookedAt,
    amount: Math.abs(tx.amount),
    kind,
    merchant: tx.description,
    category: kind === 'income' ? 'income' : guessCategory(tx.description),
    accountId: tx.accountId,
  }
}

export function toLinkedAccount(acc: ProviderAccount, inst: Institution, providerId: string): LinkedAccount {
  return {
    id: acc.id,
    providerId,
    institutionId: inst.id,
    institutionName: inst.name,
    type: acc.type,
    displayName: acc.name,
    mask: acc.mask,
    balance: acc.balance,
    linkedAt: new Date().toISOString(),
  }
}
