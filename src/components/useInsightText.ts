import { useApp } from '../context'
import { formatDate } from '../lib/format'
import type { TKey } from '../lib/i18n'
import type { Insight } from '../lib/insights'
import type { CategoryId } from '../types'

const MONEY_KEYS = new Set([
  'perDay', 'available', 'committed', 'amount', 'spent', 'limit', 'over', 'left', 'projected', 'avg',
  'monthly', 'annual', 'from', 'to', 'avgNet', 'needed', 'remaining', 'total',
])

export function useInsightText() {
  const { t, money, state } = useApp()
  return (ins: Insight) => {
    const p: Record<string, string | number> = {}
    for (const [k, v] of Object.entries(ins.params)) {
      if (MONEY_KEYS.has(k) && typeof v === 'number') p[k] = money(v)
      else if (k === 'category') p[k] = t(`cat.${v as CategoryId}`)
      else if (k === 'eta' && typeof v === 'string') p[k] = formatDate(v, state.settings.lang, { month: 'short', year: 'numeric' })
      else p[k] = v
    }
    const title = t(`insight.${ins.kind}.title` as TKey, p)
    const body = t(`insight.${ins.kind}` as TKey, p)
    const detail = ins.kind === 'safe_to_spend' ? t('insight.safe_to_spend.detail', p) : undefined
    return { title, body, detail }
  }
}
