import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  CarFront,
  ChartNoAxesCombined,
  Coins,
  Ellipsis,
  Gamepad2,
  Gem,
  Gift,
  Handbag,
  Handshake,
  HeartPulse,
  House,
  Laptop,
  Megaphone,
  MessageCircle,
  Package,
  PenLine,
  Plane,
  Smartphone,
  Sparkles,
  Star,
  ThumbsUp,
  Undo2,
  Utensils,
  Wallet,
  Zap,
  ShoppingBag,
  Tag,
} from 'lucide-react'
import type { ComponentType, ReactNode } from 'react'

const categoryIcons: Record<string, ComponentType<{ size?: number }>> = {
  'expense-food': Utensils,
  'expense-transport': CarFront,
  'expense-shopping': ShoppingBag,
  'expense-housing': House,
  'expense-utilities': Zap,
  'expense-communication': Smartphone,
  'expense-medical': HeartPulse,
  'expense-entertainment': Gamepad2,
  'expense-learning': BookOpen,
  'expense-travel': Plane,
  'expense-gifts': Gift,
  'expense-other': Ellipsis,
  'income-salary': BriefcaseBusiness,
  'income-bonus': Award,
  'income-part-time': Laptop,
  'income-investment': ChartNoAxesCombined,
  'income-refund': Undo2,
  'income-red-packet': Gift,
  'income-other': Wallet,
  'wechat-traffic': ChartNoAxesCombined,
  'wechat-appreciation': ThumbsUp,
  'wechat-paid-content': Gem,
  'wechat-knowledge-product': Package,
  'wechat-commercial': Handshake,
  'wechat-other': Sparkles,
  'zhihu-zizhi': Star,
  'zhihu-platform-other': Coins,
  'zhihu-consultation': MessageCircle,
  'zhihu-paid-content': Gem,
  'zhihu-knowledge-product': Package,
  'zhihu-commercial': Handshake,
  'zhihu-other': Sparkles,
}

const incomeSourceIcons: Record<string, ComponentType<{ size?: number }>> = {
  wechat: Megaphone,
  zhihu: PenLine,
  other: Handbag,
}

export function categoryIcon(
  id: string,
  emoji: string,
  showEmoji: boolean,
  size = 22,
): ReactNode {
  if (showEmoji) return <span aria-hidden="true">{emoji}</span>
  const Icon = categoryIcons[id] ?? Tag
  return <Icon size={size} aria-hidden="true" />
}

export function incomeSourceIcon(
  id: string,
  emoji: string,
  showEmoji: boolean,
  size = 18,
): ReactNode {
  if (showEmoji) return <span aria-hidden="true">{emoji}</span>
  const Icon = incomeSourceIcons[id] ?? Wallet
  return <Icon size={size} aria-hidden="true" />
}

