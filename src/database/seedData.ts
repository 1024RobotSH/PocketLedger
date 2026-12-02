import type {
  Category,
  IncomeCategoryGroup,
  IncomeSource,
  TransactionType,
} from './types'

type SeedCategory = Omit<Category, 'createdAt' | 'updatedAt'>
type SeedIncomeSource = Omit<IncomeSource, 'createdAt' | 'updatedAt'>

export const DEFAULT_EXPENSE_CATEGORIES: SeedCategory[] = [
  { id: 'expense-food', name: '餐饮', type: 'expense', sourceId: null, incomeGroup: null, icon: '🍜', color: '#DC2626', sortOrder: 0, isDefault: true, isActive: true },
  { id: 'expense-transport', name: '交通', type: 'expense', sourceId: null, incomeGroup: null, icon: '🚕', color: '#DC2626', sortOrder: 1, isDefault: true, isActive: true },
  { id: 'expense-shopping', name: '购物', type: 'expense', sourceId: null, incomeGroup: null, icon: '🛒', color: '#DC2626', sortOrder: 2, isDefault: true, isActive: true },
  { id: 'expense-housing', name: '住房', type: 'expense', sourceId: null, incomeGroup: null, icon: '🏠', color: '#DC2626', sortOrder: 3, isDefault: true, isActive: true },
  { id: 'expense-other', name: '培训', type: 'expense', sourceId: null, incomeGroup: null, icon: '🏫', color: '#DC2626', sortOrder: 4, isDefault: true, isActive: true },
  { id: 'expense-utilities', name: '水电燃气', type: 'expense', sourceId: null, incomeGroup: null, icon: '⚡', color: '#DC2626', sortOrder: 5, isDefault: true, isActive: true },
  { id: 'expense-communication', name: '通讯', type: 'expense', sourceId: null, incomeGroup: null, icon: '📱', color: '#DC2626', sortOrder: 6, isDefault: true, isActive: true },
  { id: 'expense-medical', name: '医疗', type: 'expense', sourceId: null, incomeGroup: null, icon: '💊', color: '#DC2626', sortOrder: 7, isDefault: true, isActive: true },
  { id: 'expense-entertainment', name: '娱乐', type: 'expense', sourceId: null, incomeGroup: null, icon: '🎮', color: '#DC2626', sortOrder: 8, isDefault: true, isActive: true },
  { id: 'expense-learning', name: '学习', type: 'expense', sourceId: null, incomeGroup: null, icon: '📚', color: '#DC2626', sortOrder: 9, isDefault: true, isActive: true },
  { id: 'expense-travel', name: '旅行', type: 'expense', sourceId: null, incomeGroup: null, icon: '✈️', color: '#DC2626', sortOrder: 10, isDefault: true, isActive: true },
  { id: 'expense-gifts', name: '人情往来', type: 'expense', sourceId: null, incomeGroup: null, icon: '🎁', color: '#DC2626', sortOrder: 11, isDefault: true, isActive: true },
]

const rentCategory: SeedCategory = {
  id: 'income-rent',
  name: '租金',
  type: 'income',
  sourceId: null,
  incomeGroup: 'basic',
  icon: '🏠',
  color: '#16A34A',
  sortOrder: 2,
  isDefault: true,
  isActive: true,
}

export const DEFAULT_INCOME_CATEGORIES: SeedCategory[] = [
  { id: 'income-salary', name: '工资', type: 'income', sourceId: null, incomeGroup: 'basic', icon: '💼', color: '#16A34A', sortOrder: 0, isDefault: true, isActive: true },
  { id: 'income-bonus', name: '奖金', type: 'income', sourceId: null, incomeGroup: 'basic', icon: '🏆', color: '#16A34A', sortOrder: 1, isDefault: true, isActive: true },
  rentCategory,
  { id: 'income-investment', name: '投资收益', type: 'income', sourceId: null, incomeGroup: 'other', icon: '📈', color: '#16A34A', sortOrder: 0, isDefault: true, isActive: true },
  { id: 'income-refund', name: '退款', type: 'income', sourceId: null, incomeGroup: 'other', icon: '↩️', color: '#16A34A', sortOrder: 1, isDefault: true, isActive: true },
  { id: 'income-red-packet', name: '红包', type: 'income', sourceId: null, incomeGroup: 'other', icon: '🧧', color: '#16A34A', sortOrder: 2, isDefault: true, isActive: true },
]

const wechatCategories: SeedCategory[] = [
  { id: 'wechat-traffic', name: '流量主', type: 'income', sourceId: 'wechat', incomeGroup: 'wechat', icon: '📊', color: '#15803D', sortOrder: 0, isDefault: true, isActive: true },
  { id: 'wechat-appreciation', name: '内容赞赏', type: 'income', sourceId: 'wechat', incomeGroup: 'wechat', icon: '👏', color: '#15803D', sortOrder: 1, isDefault: true, isActive: true },
  { id: 'wechat-paid-content', name: '文章付费', type: 'income', sourceId: 'wechat', incomeGroup: 'wechat', icon: '💎', color: '#15803D', sortOrder: 2, isDefault: true, isActive: true },
  { id: 'wechat-knowledge-product', name: '知识产品', type: 'income', sourceId: 'wechat', incomeGroup: 'wechat', icon: '📦', color: '#15803D', sortOrder: 3, isDefault: true, isActive: true },
  { id: 'wechat-commercial', name: '商业合作', type: 'income', sourceId: 'wechat', incomeGroup: 'wechat', icon: '🤝', color: '#15803D', sortOrder: 4, isDefault: true, isActive: true },
]

const zhihuAppreciationCategory: SeedCategory = {
  id: 'zhihu-appreciation',
  name: '内容赞赏',
  type: 'income',
  sourceId: 'zhihu',
  incomeGroup: 'zhihu',
  icon: '👏',
  color: '#2563EB',
  sortOrder: 1,
  isDefault: true,
  isActive: true,
}
const zhihuCheckinCategory: SeedCategory = {
  id: 'zhihu-checkin',
  name: '打卡挑战',
  type: 'income',
  sourceId: 'zhihu',
  incomeGroup: 'zhihu',
  icon: '🏅',
  color: '#2563EB',
  sortOrder: 3,
  isDefault: true,
  isActive: true,
}
const zhihuCommentCategory: SeedCategory = {
  id: 'zhihu-comment-plan',
  name: '评论计划',
  type: 'income',
  sourceId: 'zhihu',
  incomeGroup: 'zhihu',
  icon: '💬',
  color: '#2563EB',
  sortOrder: 4,
  isDefault: true,
  isActive: true,
}

const zhihuCategories: SeedCategory[] = [
  { id: 'zhihu-zizhi', name: '致知计划', type: 'income', sourceId: 'zhihu', incomeGroup: 'zhihu', icon: '🌟', color: '#2563EB', sortOrder: 0, isDefault: true, isActive: true },
  zhihuAppreciationCategory,
  { id: 'zhihu-consultation', name: '付费咨询', type: 'income', sourceId: 'zhihu', incomeGroup: 'zhihu', icon: '💬', color: '#2563EB', sortOrder: 2, isDefault: true, isActive: true },
  zhihuCheckinCategory,
  zhihuCommentCategory,
  { id: 'zhihu-commercial', name: '商业合作', type: 'income', sourceId: 'zhihu', incomeGroup: 'zhihu', icon: '🤝', color: '#2563EB', sortOrder: 5, isDefault: true, isActive: true },
  { id: 'zhihu-paid-content', name: '付费专栏', type: 'income', sourceId: 'zhihu', incomeGroup: 'zhihu', icon: '💎', color: '#2563EB', sortOrder: 6, isDefault: true, isActive: true },
  { id: 'zhihu-knowledge-product', name: '知识产品', type: 'income', sourceId: 'zhihu', incomeGroup: 'zhihu', icon: '📦', color: '#2563EB', sortOrder: 7, isDefault: true, isActive: true },
]

export const NEW_DEFAULT_INCOME_CATEGORIES: SeedCategory[] = [
  rentCategory,
  zhihuAppreciationCategory,
  zhihuCheckinCategory,
  zhihuCommentCategory,
]

export const LEGACY_OTHER_INCOME_CATEGORY_IDS = [
  'income-part-time',
  'income-other',
  'wechat-other',
  'zhihu-platform-other',
  'zhihu-other',
] as const

export const DEFAULT_CATEGORIES: SeedCategory[] = [
  ...DEFAULT_EXPENSE_CATEGORIES,
  ...DEFAULT_INCOME_CATEGORIES,
  ...wechatCategories,
  ...zhihuCategories,
]

export const DEFAULT_INCOME_SOURCES: SeedIncomeSource[] = [
  { id: 'wechat', name: '公众号', icon: '📣', color: '#15803D', sortOrder: 0, isActive: true },
  { id: 'zhihu', name: '知乎平台', icon: '✒️', color: '#2563EB', sortOrder: 1, isActive: true },
  { id: 'other', name: '其他收入', icon: '🧩', color: '#6B7280', sortOrder: 2, isActive: true },
]

export function migrateLegacyIncomeCategory(
  category: Pick<Category, 'id' | 'name' | 'type' | 'sourceId'>,
): Pick<Category, 'name' | 'incomeGroup'> {
  if (category.type === 'expense') {
    return { name: category.name, incomeGroup: null }
  }

  let incomeGroup: IncomeCategoryGroup
  if (category.sourceId === 'wechat' && category.id !== 'wechat-other') {
    incomeGroup = 'wechat'
  } else if (
    category.sourceId === 'zhihu' &&
    category.id !== 'zhihu-platform-other' &&
    category.id !== 'zhihu-other'
  ) {
    incomeGroup = 'zhihu'
  } else if (
    category.sourceId == null &&
    (category.id === 'income-salary' ||
      category.id === 'income-bonus' ||
      category.id === 'income-rent' ||
      category.name === '工资' ||
      category.name === '奖金' ||
      category.name === '租金')
  ) {
    incomeGroup = 'basic'
  } else {
    incomeGroup = 'other'
  }

  const legacyNames: Record<string, { previous: string; next: string }> = {
    'wechat-traffic': { previous: '平台流量收益', next: '流量主' },
    'wechat-appreciation': { previous: '文章赞赏', next: '内容赞赏' },
    'wechat-paid-content': { previous: '付费内容', next: '文章付费' },
    'zhihu-paid-content': { previous: '付费内容', next: '付费专栏' },
  }
  const rename = legacyNames[category.id]
  return {
    name: rename?.previous === category.name ? rename.next : category.name,
    incomeGroup,
  }
}

export function isTransactionType(value: unknown): value is TransactionType {
  return value === 'income' || value === 'expense'
}
