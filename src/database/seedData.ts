import type { Category, IncomeSource, TransactionType } from './types'

type SeedCategory = Omit<Category, 'createdAt' | 'updatedAt'>
type SeedIncomeSource = Omit<IncomeSource, 'createdAt' | 'updatedAt'>

export const DEFAULT_EXPENSE_CATEGORIES: SeedCategory[] = [
  { id: 'expense-food', name: '餐饮', type: 'expense', sourceId: null, icon: '🍜', color: '#DC2626', sortOrder: 0, isDefault: true, isActive: true },
  { id: 'expense-transport', name: '交通', type: 'expense', sourceId: null, icon: '🚕', color: '#DC2626', sortOrder: 1, isDefault: true, isActive: true },
  { id: 'expense-shopping', name: '购物', type: 'expense', sourceId: null, icon: '🛒', color: '#DC2626', sortOrder: 2, isDefault: true, isActive: true },
  { id: 'expense-housing', name: '住房', type: 'expense', sourceId: null, icon: '🏠', color: '#DC2626', sortOrder: 3, isDefault: true, isActive: true },
  { id: 'expense-utilities', name: '水电燃气', type: 'expense', sourceId: null, icon: '⚡', color: '#DC2626', sortOrder: 4, isDefault: true, isActive: true },
  { id: 'expense-communication', name: '通讯', type: 'expense', sourceId: null, icon: '📱', color: '#DC2626', sortOrder: 5, isDefault: true, isActive: true },
  { id: 'expense-medical', name: '医疗', type: 'expense', sourceId: null, icon: '💊', color: '#DC2626', sortOrder: 6, isDefault: true, isActive: true },
  { id: 'expense-entertainment', name: '娱乐', type: 'expense', sourceId: null, icon: '🎮', color: '#DC2626', sortOrder: 7, isDefault: true, isActive: true },
  { id: 'expense-learning', name: '学习', type: 'expense', sourceId: null, icon: '📚', color: '#DC2626', sortOrder: 8, isDefault: true, isActive: true },
  { id: 'expense-travel', name: '旅行', type: 'expense', sourceId: null, icon: '✈️', color: '#DC2626', sortOrder: 9, isDefault: true, isActive: true },
  { id: 'expense-gifts', name: '人情往来', type: 'expense', sourceId: null, icon: '🎁', color: '#DC2626', sortOrder: 10, isDefault: true, isActive: true },
  { id: 'expense-other', name: '其他', type: 'expense', sourceId: null, icon: '✨', color: '#DC2626', sortOrder: 11, isDefault: true, isActive: true },
]

export const DEFAULT_INCOME_CATEGORIES: SeedCategory[] = [
  { id: 'income-salary', name: '工资', type: 'income', sourceId: null, icon: '💼', color: '#16A34A', sortOrder: 0, isDefault: true, isActive: true },
  { id: 'income-bonus', name: '奖金', type: 'income', sourceId: null, icon: '🏆', color: '#16A34A', sortOrder: 1, isDefault: true, isActive: true },
  { id: 'income-part-time', name: '兼职', type: 'income', sourceId: null, icon: '💻', color: '#16A34A', sortOrder: 2, isDefault: true, isActive: true },
  { id: 'income-investment', name: '投资收益', type: 'income', sourceId: null, icon: '📈', color: '#16A34A', sortOrder: 3, isDefault: true, isActive: true },
  { id: 'income-refund', name: '退款', type: 'income', sourceId: null, icon: '↩️', color: '#16A34A', sortOrder: 4, isDefault: true, isActive: true },
  { id: 'income-red-packet', name: '红包', type: 'income', sourceId: null, icon: '🧧', color: '#16A34A', sortOrder: 5, isDefault: true, isActive: true },
  { id: 'income-other', name: '其他收入', type: 'income', sourceId: null, icon: '👛', color: '#16A34A', sortOrder: 6, isDefault: true, isActive: true },
]

const wechatCategories: SeedCategory[] = [
  { id: 'wechat-traffic', name: '平台流量收益', type: 'income', sourceId: 'wechat', icon: '📊', color: '#15803D', sortOrder: 0, isDefault: true, isActive: true },
  { id: 'wechat-appreciation', name: '文章赞赏', type: 'income', sourceId: 'wechat', icon: '👏', color: '#15803D', sortOrder: 1, isDefault: true, isActive: true },
  { id: 'wechat-paid-content', name: '付费内容', type: 'income', sourceId: 'wechat', icon: '💎', color: '#15803D', sortOrder: 2, isDefault: true, isActive: true },
  { id: 'wechat-knowledge-product', name: '知识产品', type: 'income', sourceId: 'wechat', icon: '📦', color: '#15803D', sortOrder: 3, isDefault: true, isActive: true },
  { id: 'wechat-commercial', name: '商业合作', type: 'income', sourceId: 'wechat', icon: '🤝', color: '#15803D', sortOrder: 4, isDefault: true, isActive: true },
  { id: 'wechat-other', name: '其他', type: 'income', sourceId: 'wechat', icon: '✨', color: '#15803D', sortOrder: 5, isDefault: true, isActive: true },
]

const zhihuCategories: SeedCategory[] = [
  { id: 'zhihu-zizhi', name: '致知计划', type: 'income', sourceId: 'zhihu', icon: '🌟', color: '#2563EB', sortOrder: 0, isDefault: true, isActive: true },
  { id: 'zhihu-platform-other', name: '平台其他收益', type: 'income', sourceId: 'zhihu', icon: '🪙', color: '#2563EB', sortOrder: 1, isDefault: true, isActive: true },
  { id: 'zhihu-consultation', name: '付费咨询', type: 'income', sourceId: 'zhihu', icon: '💬', color: '#2563EB', sortOrder: 2, isDefault: true, isActive: true },
  { id: 'zhihu-paid-content', name: '付费内容', type: 'income', sourceId: 'zhihu', icon: '💎', color: '#2563EB', sortOrder: 3, isDefault: true, isActive: true },
  { id: 'zhihu-knowledge-product', name: '知识产品', type: 'income', sourceId: 'zhihu', icon: '📦', color: '#2563EB', sortOrder: 4, isDefault: true, isActive: true },
  { id: 'zhihu-commercial', name: '商业合作', type: 'income', sourceId: 'zhihu', icon: '🤝', color: '#2563EB', sortOrder: 5, isDefault: true, isActive: true },
  { id: 'zhihu-other', name: '其他', type: 'income', sourceId: 'zhihu', icon: '✨', color: '#2563EB', sortOrder: 6, isDefault: true, isActive: true },
]

export const DEFAULT_CATEGORIES: SeedCategory[] = [
  ...DEFAULT_EXPENSE_CATEGORIES,
  ...DEFAULT_INCOME_CATEGORIES,
  ...wechatCategories,
  ...zhihuCategories,
]

export const DEFAULT_INCOME_SOURCES: SeedIncomeSource[] = [
  { id: 'wechat', name: '微信公众号', icon: '📣', color: '#15803D', sortOrder: 0, isActive: true },
  { id: 'zhihu', name: '知乎', icon: '✒️', color: '#2563EB', sortOrder: 1, isActive: true },
  { id: 'other', name: '其他收入', icon: '👜', color: '#6B7280', sortOrder: 2, isActive: true },
]

export function isTransactionType(value: unknown): value is TransactionType {
  return value === 'income' || value === 'expense'
}
