import { mulberry32 } from '../lib/demo'
import { addDays, parseISODate, round3, toISODate } from '../lib/format'
import type { Consent, FinanceProvider, Institution, ProviderAccount, ProviderTransaction } from './types'

const INSTITUTIONS: Institution[] = [
  { id: 'arab-bank', name: 'Arab Bank', nameAr: 'البنك العربي', type: 'bank', color: '#0b5c3b', initials: 'AB' },
  { id: 'housing-bank', name: 'Housing Bank', nameAr: 'بنك الإسكان', type: 'bank', color: '#c8102e', initials: 'HB' },
  { id: 'jib', name: 'Jordan Islamic Bank', nameAr: 'البنك الإسلامي الأردني', type: 'bank', color: '#00704a', initials: 'JI' },
  { id: 'etihad', name: 'Bank al Etihad', nameAr: 'بنك الاتحاد', type: 'bank', color: '#1f3a93', initials: 'BE' },
  { id: 'cab', name: 'Cairo Amman Bank', nameAr: 'بنك القاهرة عمان', type: 'bank', color: '#004b87', initials: 'CA' },
  { id: 'capital', name: 'Capital Bank', nameAr: 'كابيتال بنك', type: 'bank', color: '#6d2077', initials: 'CB' },
  { id: 'jkb', name: 'Jordan Kuwait Bank', nameAr: 'البنك الأردني الكويتي', type: 'bank', color: '#0072bc', initials: 'JK' },
  { id: 'orange-money', name: 'Orange Money', nameAr: 'أورنج موني', type: 'wallet', color: '#ff7900', initials: 'OM' },
  { id: 'zain-cash', name: 'Zain Cash', nameAr: 'زين كاش', type: 'wallet', color: '#00a7a2', initials: 'ZC' },
  { id: 'dinarak', name: 'Dinarak', nameAr: 'دينارك', type: 'wallet', color: '#1d4ed8', initials: 'DN' },
  { id: 'umniah-wallet', name: 'Umniah Wallet', nameAr: 'محفظة أمنية', type: 'wallet', color: '#8bc53f', initials: 'UW' },
  { id: 'cliq', name: 'CliQ alias', nameAr: 'اسم مستعار CliQ', type: 'cliq', color: '#5b21b6', initials: 'Cq' },
]

const MERCHANTS: { name: string; min: number; max: number; weight: number }[] = [
  { name: 'Talabat', min: 4, max: 14, weight: 6 },
  { name: 'Careem', min: 1.8, max: 6.5, weight: 6 },
  { name: 'University cafeteria', min: 1, max: 3.5, weight: 8 },
  { name: 'JETT / city bus', min: 0.5, max: 0.85, weight: 5 },
  { name: 'Carrefour', min: 6, max: 32, weight: 3 },
  { name: 'Cozmo', min: 5, max: 25, weight: 1 },
  { name: 'Zain top-up', min: 3, max: 10, weight: 1 },
  { name: 'Orange top-up', min: 3, max: 10, weight: 1 },
  { name: 'Umniah top-up', min: 3, max: 10, weight: 1 },
  { name: 'Shawarma Reem', min: 1.5, max: 4, weight: 3 },
  { name: 'Gloria Jean\'s Coffee', min: 2, max: 5, weight: 2 },
  { name: 'Taj Cinemas', min: 3.5, max: 14, weight: 1 },
  { name: 'Library printing', min: 0.5, max: 4, weight: 2 },
]

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/**
 * Sandbox Open Finance provider. Deterministic per institution so re-linking the
 * same bank returns the same history (and duplicates are skipped on import).
 */
export function createMockProvider(latency = 450): FinanceProvider {
  const consents = new Map<string, Consent>()
  return {
    id: 'sandbox',
    label: 'Budgetly sandbox',
    sandbox: true,

    async listInstitutions() {
      await sleep(latency / 3)
      return INSTITUTIONS
    },

    async authorize(request, credentials) {
      await sleep(latency * 2)
      if (!credentials.username.trim()) throw new Error('username_required')
      if (!/^\d{6}$/.test(credentials.otp)) throw new Error('invalid_otp')
      const now = new Date()
      const consent: Consent = {
        consentId: `cns_${hash(request.institutionId + credentials.username + now.getTime()).toString(36)}`,
        institutionId: request.institutionId,
        scopes: request.scopes,
        grantedAt: now.toISOString(),
        expiresAt: addDays(now, request.expiresInDays).toISOString(),
      }
      consents.set(consent.consentId, consent)
      return consent
    },

    async fetchAccounts(consent) {
      await sleep(latency)
      const inst = INSTITUTIONS.find((i) => i.id === consent.institutionId)
      if (!inst) throw new Error('unknown_institution')
      const rnd = mulberry32(hash(inst.id))
      const mask = String(1000 + Math.floor(rnd() * 9000))
      const accounts: ProviderAccount[] = [
        {
          id: `${inst.id}-main`,
          institutionId: inst.id,
          name: inst.type === 'bank' ? 'Student current account' : inst.type === 'wallet' ? 'Wallet balance' : 'CliQ linked account',
          type: inst.type,
          mask,
          currency: 'JOD',
          balance: round3(40 + rnd() * 260),
        },
      ]
      return accounts
    },

    async fetchTransactions(consent, accountId, range) {
      await sleep(latency * 1.5)
      if (!consent.scopes.includes('transactions')) return []
      const rnd = mulberry32(hash(accountId))
      const totalWeight = MERCHANTS.reduce((a, m) => a + m.weight, 0)
      const pickMerchant = () => {
        let r = rnd() * totalWeight
        for (const m of MERCHANTS) {
          if ((r -= m.weight) <= 0) return m
        }
        return MERCHANTS[0]
      }
      const out: ProviderTransaction[] = []
      const from = parseISODate(range.from)
      const to = parseISODate(range.to)
      let i = 0
      for (let d = new Date(from); d <= to; d = addDays(d, 1)) {
        const perDay = rnd() < 0.35 ? 0 : 1 + Math.floor(rnd() * 2)
        for (let k = 0; k < perDay; k++) {
          const m = pickMerchant()
          out.push({
            id: `${accountId}-${toISODate(d)}-${i++}`,
            accountId,
            bookedAt: toISODate(d),
            amount: -round3(m.min + rnd() * (m.max - m.min)),
            description: m.name,
          })
        }
        if (d.getDate() === 1 && accountId.includes('main')) {
          out.push({ id: `${accountId}-${toISODate(d)}-in`, accountId, bookedAt: toISODate(d), amount: 150, description: 'CliQ in — family transfer' })
        }
      }
      return out
    },

    async revoke(consentId) {
      await sleep(latency / 2)
      consents.delete(consentId)
    },
  }
}
