import type {
  Category,
  IncomeSource,
  Transaction,
  TransactionType,
} from '../database/types'
import { CategoryRepository } from '../repositories/categoryRepository'
import { IncomeSourceRepository } from '../repositories/incomeSourceRepository'
import { TransactionRepository } from '../repositories/transactionRepository'

export const BILL_PAGE_SIZE = 50

export interface BillFilters {
  startDate?: string
  endDate?: string
  type?: TransactionType
  categoryId?: string
  incomeSourceId?: string | null
  minAmount?: number
  maxAmount?: number
  keyword?: string
}

export interface BillListItem {
  transaction: Transaction
  category: Category
  incomeSource?: IncomeSource
}

export interface BillListPage {
  items: BillListItem[]
  page: number
  pageSize: number
  total: number
  hasMore: boolean
}

export interface BillFilterOptions {
  categories: Category[]
  incomeSources: IncomeSource[]
}

export type EditableTransactionFields = Pick<
  Transaction,
  | 'amount'
  | 'categoryId'
  | 'incomeSourceId'
  | 'note'
  | 'transactionDate'
  | 'transactionTime'
>

export interface BillServiceRepositories {
  transactions: TransactionRepository
  categories: CategoryRepository
  incomeSources: IncomeSourceRepository
}

const defaultRepositories: BillServiceRepositories = {
  transactions: new TransactionRepository(),
  categories: new CategoryRepository(),
  incomeSources: new IncomeSourceRepository(),
}

export async function getBillFilterOptions(
  repositories: BillServiceRepositories = defaultRepositories,
): Promise<BillFilterOptions> {
  const [incomeCategories, expenseCategories, incomeSources] =
    await Promise.all([
      repositories.categories.listByType('income', false),
      repositories.categories.listByType('expense', false),
      repositories.incomeSources.list(false),
    ])
  return {
    categories: [...incomeCategories, ...expenseCategories],
    incomeSources,
  }
}

export async function listBills(
  filters: BillFilters = {},
  page = 1,
  repositories: BillServiceRepositories = defaultRepositories,
): Promise<BillListPage> {
  validateFilters(filters)
  if (!Number.isInteger(page) || page < 1) {
    throw new RangeError('账单页码必须是大于 0 的整数')
  }

  const [transactions, options] = await Promise.all([
    repositories.transactions.listActive(),
    getBillFilterOptions(repositories),
  ])
  const categoriesById = new Map(
    options.categories.map((category) => [category.id, category]),
  )
  const sourcesById = new Map(
    options.incomeSources.map((source) => [source.id, source]),
  )
  const keyword = filters.keyword?.trim().toLocaleLowerCase()

  const filtered = transactions.filter((transaction) => {
    if (filters.startDate && transaction.transactionDate < filters.startDate) {
      return false
    }
    if (filters.endDate && transaction.transactionDate > filters.endDate) {
      return false
    }
    if (filters.type && transaction.type !== filters.type) return false
    if (
      filters.categoryId &&
      transaction.categoryId !== filters.categoryId
    ) {
      return false
    }
    if (filters.incomeSourceId !== undefined) {
      if (transaction.type !== 'income') return false
      if (
        (transaction.incomeSourceId ?? null) !== filters.incomeSourceId
      ) {
        return false
      }
    }
    if (filters.minAmount !== undefined && transaction.amount < filters.minAmount) {
      return false
    }
    if (filters.maxAmount !== undefined && transaction.amount > filters.maxAmount) {
      return false
    }
    if (keyword) {
      const categoryName = categoriesById.get(transaction.categoryId)?.name
      const sourceName = transaction.incomeSourceId
        ? sourcesById.get(transaction.incomeSourceId)?.name
        : undefined
      const searchableText = [
        transaction.note,
        categoryName,
        sourceName,
      ]
        .filter((value): value is string => Boolean(value))
        .join(' ')
        .toLocaleLowerCase()
      if (!searchableText.includes(keyword)) return false
    }
    return true
  })

  const pageSize = BILL_PAGE_SIZE
  const start = (page - 1) * pageSize
  const items = filtered.slice(start, start + pageSize).map((transaction) => {
    const category = categoriesById.get(transaction.categoryId)
    if (!category) {
      throw new Error(`账单 ${transaction.id} 关联的分类不存在`)
    }
    const incomeSource =
      transaction.incomeSourceId == null
        ? undefined
        : sourcesById.get(transaction.incomeSourceId)
    if (transaction.incomeSourceId != null && !incomeSource) {
      throw new Error(`账单 ${transaction.id} 关联的收入渠道不存在`)
    }
    return { transaction, category, incomeSource }
  })

  return {
    items,
    page,
    pageSize,
    total: filtered.length,
    hasMore: start + items.length < filtered.length,
  }
}

export async function listDeletedBills(
  repositories: BillServiceRepositories = defaultRepositories,
): Promise<BillListItem[]> {
  const [transactions, options] = await Promise.all([
    repositories.transactions.listDeleted(),
    getBillFilterOptions(repositories),
  ])
  const categoriesById = new Map(
    options.categories.map((category) => [category.id, category]),
  )
  const sourcesById = new Map(
    options.incomeSources.map((source) => [source.id, source]),
  )
  return transactions.map((transaction) => {
    const category = categoriesById.get(transaction.categoryId)
    if (!category) {
      throw new Error(`回收站账单 ${transaction.id} 关联的分类不存在`)
    }
    const incomeSource =
      transaction.incomeSourceId == null
        ? undefined
        : sourcesById.get(transaction.incomeSourceId)
    if (transaction.incomeSourceId != null && !incomeSource) {
      throw new Error(`回收站账单 ${transaction.id} 关联的收入渠道不存在`)
    }
    return { transaction, category, incomeSource }
  })
}

export async function updateBill(
  id: string,
  fields: EditableTransactionFields,
  repository: TransactionRepository = defaultRepositories.transactions,
): Promise<Transaction> {
  const existing = await repository.getById(id)
  if (!existing) throw new Error('账单不存在或已进入回收站')

  const updated: Transaction = {
    ...existing,
    ...fields,
    updatedAt: new Date().toISOString(),
  }
  if (fields.transactionTime === undefined) delete updated.transactionTime
  await repository.update(updated)
  return updated
}

export async function deleteBill(
  id: string,
  repository: TransactionRepository = defaultRepositories.transactions,
): Promise<Transaction> {
  const transaction = await repository.getById(id)
  if (!transaction) throw new Error('账单不存在或已进入回收站')
  await repository.softDelete(id)
  return transaction
}

export async function restoreBill(
  id: string,
  repository: TransactionRepository = defaultRepositories.transactions,
): Promise<void> {
  const transaction = await repository.getIncludingDeleted(id)
  if (!transaction) throw new Error('回收站账单不存在')
  if (transaction.deletedAt == null) {
    throw new Error('该账单不在回收站中')
  }
  await repository.restore(id)
}

export async function permanentlyDeleteBill(
  id: string,
  repository: TransactionRepository = defaultRepositories.transactions,
): Promise<void> {
  const transaction = await repository.getIncludingDeleted(id)
  if (!transaction) throw new Error('回收站账单不存在')
  if (transaction.deletedAt == null) {
    throw new Error('只能彻底删除回收站中的账单')
  }
  await repository.permanentlyDelete(id)
}

function validateFilters(filters: BillFilters): void {
  if (
    filters.startDate !== undefined &&
    !isDateString(filters.startDate)
  ) {
    throw new RangeError('开始日期必须为有效的 YYYY-MM-DD 日期')
  }
  if (filters.endDate !== undefined && !isDateString(filters.endDate)) {
    throw new RangeError('结束日期必须为有效的 YYYY-MM-DD 日期')
  }
  if (
    filters.startDate &&
    filters.endDate &&
    filters.startDate > filters.endDate
  ) {
    throw new RangeError('开始日期不能晚于结束日期')
  }
  if (
    filters.type !== undefined &&
    filters.type !== 'income' &&
    filters.type !== 'expense'
  ) {
    throw new RangeError('收支类型筛选无效')
  }
  for (const [label, amount] of [
    ['最低金额', filters.minAmount],
    ['最高金额', filters.maxAmount],
  ] as const) {
    if (
      amount !== undefined &&
      (!Number.isSafeInteger(amount) || amount < 0)
    ) {
      throw new RangeError(`${label}必须为非负整数分`)
    }
  }
  if (
    filters.minAmount !== undefined &&
    filters.maxAmount !== undefined &&
    filters.minAmount > filters.maxAmount
  ) {
    throw new RangeError('最低金额不能大于最高金额')
  }
}

function isDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][month - 1]
  return daysInMonth !== undefined && day >= 1 && day <= daysInMonth
}
