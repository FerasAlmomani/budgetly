import type { CategoryId } from '../types'

export interface CategoryMeta {
  id: CategoryId
  color: string
  icon: string
}

/** Ordered list of expense categories (income is handled separately). */
export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  { id: 'food', color: '#f59e0b', icon: 'food' },
  { id: 'transport', color: '#3b82f6', icon: 'transport' },
  { id: 'fees', color: '#8b5cf6', icon: 'fees' },
  { id: 'books', color: '#14b8a6', icon: 'books' },
  { id: 'subscriptions', color: '#ec4899', icon: 'subscriptions' },
  { id: 'entertainment', color: '#f97316', icon: 'entertainment' },
  { id: 'shopping', color: '#06b6d4', icon: 'shopping' },
  { id: 'bills', color: '#64748b', icon: 'bills' },
  { id: 'other', color: '#a3a3a3', icon: 'other' },
]

export const INCOME_CATEGORY: CategoryMeta = { id: 'income', color: '#10b981', icon: 'income' }

export const ALL_CATEGORIES: CategoryMeta[] = [...EXPENSE_CATEGORIES, INCOME_CATEGORY]

export function categoryMeta(id: CategoryId): CategoryMeta {
  return ALL_CATEGORIES.find((c) => c.id === id) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]
}

/** Best-effort auto-categorisation for imported/CSV rows. */
const RULES: [RegExp, CategoryId][] = [
  [/talabat|careem food|mcdonald|kfc|shawarma|cafeteria|cafe|coffee|starbucks|bakery|falafel|restaurant|زعتر|مطعم/i, 'food'],
  [/careem|uber|jett|bus|taxi|fuel|total|manaseer|jopetrol|metro|بنزين/i, 'transport'],
  [/tuition|university|uni fee|registration|credit hours|رسوم/i, 'fees'],
  [/book|library|stationery|print|مكتبة/i, 'books'],
  [/netflix|spotify|shahid|anghami|osn|youtube|apple\.com|icloud|chatgpt|disney|prime|notion|canva/i, 'subscriptions'],
  [/cinema|taj|vox|playstation|steam|game|bowling/i, 'entertainment'],
  [/carrefour|cozmo|zara|h&m|amazon|shein|noon|mall|ikea|safeway/i, 'shopping'],
  [/zain|orange|umniah|electric|water|internet|fiber|rent|kahraba|كهرباء/i, 'bills'],
  [/salary|allowance|transfer from|refund|scholarship|cliq in|راتب|مصروف/i, 'income'],
]

export function guessCategory(merchant: string): CategoryId {
  for (const [re, cat] of RULES) if (re.test(merchant)) return cat
  return 'other'
}
