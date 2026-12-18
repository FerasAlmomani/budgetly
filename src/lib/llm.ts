import type { AppState, Lang, LlmSettings } from '../types'
import { byCategory, inMonth, incomeInMonth, lastMonths, merchantStats, spendInMonth } from './analytics'
import type { Insight } from './insights'
import type { Subscription } from './subscriptions'

/**
 * Builds an aggregated, anonymised snapshot of the month. Raw transactions,
 * names and account numbers never leave the device — only totals.
 */
export function buildSummaryPayload(state: AppState, insights: Insight[], subs: Subscription[], today = new Date()) {
  const months = lastMonths(today, 3)
  const current = months[months.length - 1]
  return {
    currency: 'JOD',
    monthlyIncome: state.profile.monthlyIncome,
    months: months.map((k) => ({ month: k, spent: spendInMonth(state.transactions, k), income: incomeInMonth(state.transactions, k) })),
    currentMonthByCategory: byCategory(inMonth(state.transactions, current)),
    budgets: state.budgets,
    topMerchantsThisMonth: merchantStats(inMonth(state.transactions, current)).slice(0, 5),
    subscriptions: subs.filter((s) => s.active).map((s) => ({ name: s.merchant, monthly: s.monthlyCost, flags: s.flags })),
    goals: state.goals.map((g) => ({ name: g.name, target: g.target, saved: g.saved, deadline: g.deadline })),
    ruleBasedFindings: insights.map((i) => ({ kind: i.kind, ...i.params })),
  }
}

export function buildMessages(payload: unknown, lang: Lang) {
  const language = lang === 'ar' ? 'Arabic (Jordanian-friendly, simple)' : 'English'
  return [
    {
      role: 'system',
      content:
        'You are a friendly personal-finance coach for university students in Jordan. ' +
        'Amounts are in Jordanian dinars (JD, 3 decimals). Be concrete, warm and brief. ' +
        `Reply in ${language} using Markdown: a 2-sentence overview, then 3-5 bullet points with specific, ` +
        'actionable suggestions that reference the numbers, then one encouraging closing line. No disclaimers.',
    },
    { role: 'user', content: `Here is my spending snapshot as JSON:\n${JSON.stringify(payload)}` },
  ]
}

/** Calls any OpenAI-compatible /chat/completions endpoint with the user's own key. */
export async function requestSummary(settings: LlmSettings, payload: unknown, lang: Lang, signal?: AbortSignal): Promise<string> {
  if (!settings.apiKey) throw new Error('missing_key')
  const base = settings.endpoint.replace(/\/+$/, '')
  const url = /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey}` },
    body: JSON.stringify({ model: settings.model, temperature: 0.4, messages: buildMessages(payload, lang) }),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}`)
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  const content = data.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('empty_response')
  return content
}
