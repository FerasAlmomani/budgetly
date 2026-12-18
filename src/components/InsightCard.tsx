import {
  AlertTriangle,
  BadgePercent,
  CalendarClock,
  Flame,
  PiggyBank,
  Repeat,
  Store,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { Insight, InsightKind } from '../lib/insights'
import { useInsightText } from './useInsightText'

const ICONS: Record<InsightKind, LucideIcon> = {
  safe_to_spend: Wallet,
  over_budget_pace: CalendarClock,
  spending_up: TrendingUp,
  spending_down: TrendingDown,
  category_spike: Flame,
  budget_exceeded: AlertTriangle,
  budget_warning: AlertTriangle,
  subscription_waste: Repeat,
  price_increase: BadgePercent,
  savings_on_track: PiggyBank,
  savings_off_track: PiggyBank,
  savings_negative: PiggyBank,
  top_merchant: Store,
}

export function InsightCard({ insight, index = 0 }: { insight: Insight; index?: number }) {
  const text = useInsightText()(insight)
  const Icon = ICONS[insight.kind]
  return (
    <article className={`insight sev-${insight.severity}`} style={{ animationDelay: `${index * 50}ms` }}>
      <span className="insight-icon" aria-hidden="true">
        <Icon size={18} strokeWidth={2.2} />
      </span>
      <div>
        <h3>{text.title}</h3>
        <p>{text.body}</p>
        {text.detail && <p className="detail">{text.detail}</p>}
      </div>
    </article>
  )
}
