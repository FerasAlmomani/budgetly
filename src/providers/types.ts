/**
 * Open Finance provider contract.
 *
 * Budgetly talks to account aggregators only through this interface. The demo
 * ships with a sandbox provider (`mockProvider`) that fabricates realistic data;
 * a real Open Finance / open-banking API (e.g. a JoPACC-style consent + AIS flow)
 * can be plugged in by implementing the same five methods.
 */

export type InstitutionType = 'bank' | 'wallet' | 'cliq'

export interface Institution {
  id: string
  name: string
  nameAr: string
  type: InstitutionType
  /** Brand-ish accent used for the generated logo tile. */
  color: string
  initials: string
}

export type ConsentScope = 'accounts' | 'balances' | 'transactions'

export interface ConsentRequest {
  institutionId: string
  scopes: ConsentScope[]
  /** How far back transactions may be read, in days. */
  historyDays: number
  /** Consent lifetime in days. */
  expiresInDays: number
  /** CliQ alias (mobile number or alias name) when linking via CliQ. */
  alias?: string
}

export interface Consent {
  consentId: string
  institutionId: string
  scopes: ConsentScope[]
  grantedAt: string
  expiresAt: string
}

export interface ProviderAccount {
  id: string
  institutionId: string
  name: string
  type: InstitutionType
  /** Last 4 digits of the IBAN / wallet number / alias. */
  mask: string
  currency: 'JOD'
  balance: number
}

export interface ProviderTransaction {
  id: string
  accountId: string
  bookedAt: string
  /** Signed: negative = money out. */
  amount: number
  description: string
}

export interface FinanceProvider {
  readonly id: string
  readonly label: string
  /** True for providers that return fabricated data. Shown prominently in the UI. */
  readonly sandbox: boolean
  listInstitutions(): Promise<Institution[]>
  /** Runs the consent + strong customer authentication step and returns a consent handle. */
  authorize(request: ConsentRequest, credentials: { username: string; otp: string }): Promise<Consent>
  fetchAccounts(consent: Consent): Promise<ProviderAccount[]>
  fetchTransactions(consent: Consent, accountId: string, range: { from: string; to: string }): Promise<ProviderTransaction[]>
  revoke(consentId: string): Promise<void>
}
