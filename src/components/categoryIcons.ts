import {
  BookOpen,
  Bus,
  Clapperboard,
  GraduationCap,
  MoreHorizontal,
  Receipt,
  Repeat,
  ShoppingBag,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { CategoryId } from '../types'

export const CATEGORY_ICONS: Record<CategoryId, LucideIcon> = {
  food: UtensilsCrossed,
  transport: Bus,
  fees: GraduationCap,
  books: BookOpen,
  subscriptions: Repeat,
  entertainment: Clapperboard,
  shopping: ShoppingBag,
  bills: Receipt,
  income: Wallet,
  other: MoreHorizontal,
}
