import type {
  Category,
  IncomeSource,
  IncomeTargetType,
  Setting,
  Transaction,
  TransactionType,
} from '../database/types'
import { CategoryRepository } from '../repositories/categoryRepository'
import { IncomeSourceRepository } from '../repositories/incomeSourceRepository'
import { IncomeTargetRepository } from '../repositories/incomeTargetRepository'
import { TransactionRepository } from '../repositories/transactionRepository'

export interface HomeTransaction {
  transaction: Transaction
  category: Category
  incomeSource?: IncomeSource
}

export interface HomeDashboardData {
  month: string
  incomeAmount: number
  expenseAmount: number
  balance: number
  totalIncomeTargetAmount: number | undefined
  sideIncomeTargetAmount: number | undefined
  recentTransactions: HomeTransaction[]
}

export interface NewTransactionInput {
  type: TransactionType
  amount: number
  categoryId: string
  incomeSourceId: string | null
  transactionDate: string
  transactionTime?: string
  note: string
}

export interface TransactionServiceRepositories {
  transactions: TransactionRepository
  categories: CategoryRepository
  incomeSources: IncomeSourceRepository
  incomeTargets?: IncomeTargetRepository
}

const defaultRepositories: TransactionServiceRepositories = {
  transactions: new TransactionRepository(),
  categories: new CategoryRepository(),
  incomeSources: new IncomeSourceRepository(),
  incomeTargets: new IncomeTargetRepository(),
}

export async function getHomeDashboard(
  month = getCurrentLocalMonth(),
  repositories: TransactionServiceRepositories = defaultRepositories,
): Promise<HomeDashboardData> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new RangeError('统计月份必须为 YYYY-MM 格式')
  }

  const [transactions, incomeCategories, expenseCategories, incomeSources] =
    await Promise.all([
      repositories.transactions.listActive(),
      repositories.categories.listByType('income', false),
      repositories.categories.listByType('expense', false),
      repositories.incomeSources.list(false),
    ])

  const categoriesById = new Map(
    [...incomeCategories, ...expenseCategories].map((category) => [
      category.id,
      category,
    ]),
  )
  const sourcesById = new Map(
    incomeSources.map((source) => [source.id, source]),
  )
  const monthTransactions = transactions.filter((transaction) =>
    transaction.transactionDate.startsWith(`${month}-`),
  )
  let incomeAmount = 0
  let expenseAmount = 0

  for (const transaction of monthTransactions) {
    if (transaction.type === 'income') {
      incomeAmount = addSafe(incomeAmount, transaction.amount)
    } else {
      expenseAmount = addSafe(expenseAmount, transaction.amount)
    }
  }

  const recentTransactions = transactions.slice(0, 5).map((transaction) => {
    const category = categoriesById.get(transaction.categoryId)
    if (!category) {
      throw new Error(`账单 ${transaction.id} 关联的分类不存在`)
    }

    const source =
      transaction.incomeSourceId == null
        ? undefined
        : sourcesById.get(transaction.incomeSourceId)
    if (transaction.incomeSourceId != null && !source) {
      throw new Error(`账单 ${transaction.id} 关联的收入渠道不存在`)
    }

    return { transaction, category, incomeSource: source }
  })

  // 读取收入目标（getForMonth 返回当月或之前最近的一条设置）
  const getTarget = async (type: IncomeTargetType): Promise<number | undefined> => {
    if (!repositories.incomeTargets) return undefined
    const target = await repositories.incomeTargets.getForMonth(month, type)
    return target && target.amount > 0 ? target.amount : undefined
  }

  const [totalIncomeTargetAmount, sideIncomeTargetAmount] = await Promise.all([
    getTarget('total'),
    getTarget('side'),
  ])

  return {
    month,
    incomeAmount,
    expenseAmount,
    balance: incomeAmount - expenseAmount,
    totalIncomeTargetAmount,
    sideIncomeTargetAmount,
    recentTransactions,
  }
}

export async function createTransaction(
  input: NewTransactionInput,
  repository: TransactionRepository = defaultRepositories.transactions,
): Promise<Transaction> {
  const timestamp = new Date().toISOString()
  const transaction: Transaction = {
    id: crypto.randomUUID(),
    type: input.type,
    amount: input.amount,
    categoryId: input.categoryId,
    incomeSourceId: input.incomeSourceId,
    note: input.note,
    transactionDate: input.transactionDate,
    ...(input.transactionTime
      ? { transactionTime: input.transactionTime }
      : {}),
    createdAt: timestamp,
    updatedAt: timestamp,
  }
  const settings: Setting[] = [
    {
      key: `recentCategory.${input.type}`,
      value: input.categoryId,
      updatedAt: timestamp,
    },
  ]

  if (input.type === 'income' && input.incomeSourceId) {
    settings.push({
      key: 'recentIncomeSource',
      value: input.incomeSourceId,
      updatedAt: timestamp,
    })
  }

  await repository.add(transaction, settings)
  return transaction
}

export function parseAmountToCents(value: string): number | undefined {
  const normalized = value.trim()
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(normalized)) {
    return undefined
  }

  const [yuanPart, centsPart = ''] = normalized.split('.')
  const yuan = Number(yuanPart || '0')
  const cents = Number(centsPart.padEnd(2, '0'))
  if (!Number.isSafeInteger(yuan)) return undefined

  const amount = yuan * 100 + cents
  return Number.isSafeInteger(amount) && amount > 0 ? amount : undefined
}

export function getCurrentLocalDate(date = new Date()): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getCurrentLocalTime(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes(),
  ).padStart(2, '0')}`
}

export function getCurrentLocalMonth(date = new Date()): string {
  return getCurrentLocalDate(date).slice(0, 7)
}

function addSafe(total: number, amount: number): number {
  const result = total + amount
  if (!Number.isSafeInteger(result)) {
    throw new Error('统计金额超出安全整数范围')
  }
  return result
}
