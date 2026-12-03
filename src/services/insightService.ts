import type {
  Category,
  Transaction,
  TransactionType,
} from '../database/types'
import { CategoryRepository } from '../repositories/categoryRepository'
import { IncomeSourceRepository } from '../repositories/incomeSourceRepository'
import { SettingsRepository } from '../repositories/settingsRepository'
import { TransactionRepository } from '../repositories/transactionRepository'
import { getInsightCacheRevision } from '../utils/insightCache'
import { isSideIncomeSource } from './statisticsService'
import { getCurrentLocalDate } from './transactionService'

export interface InsightThresholds {
  expenseChangePercent: number
  categorySharePercent: number
  categoryGrowthPercent: number
}

export interface InsightTarget {
  path: '/bills' | '/expenses' | '/income' | '/insights' | '/insights/side-income'
  query: Record<string, string>
}

export type InsightRuleId =
  | 'R1'
  | 'R2'
  | 'R3'
  | 'R4'
  | 'R5'
  | 'R6'
  | 'R7'
  | 'R8'
  | 'R9'
  | 'R10'

export interface InsightItem {
  id: string
  ruleId: InsightRuleId
  text: string
  entityIcon?: string
  target: InsightTarget
}

export interface InsightAnalysis {
  month: string
  insufficientData: boolean
  dataMonthsFound: number
  items: InsightItem[]
}

export interface CategoryExpenseTrend {
  category: Category
  points: Array<{ month: string; amount: number }>
}

export interface InsightRepositories {
  transactions: TransactionRepository
  categories: CategoryRepository
  incomeSources: IncomeSourceRepository
  settings: SettingsRepository
}

export const DEFAULT_INSIGHT_THRESHOLDS: InsightThresholds = {
  expenseChangePercent: 20,
  categorySharePercent: 30,
  categoryGrowthPercent: 30,
}

export const INSIGHT_THRESHOLDS_SETTING_KEY = 'insightThresholds'

export const DEFAULT_INSIGHT_REPOSITORIES: InsightRepositories = {
  transactions: new TransactionRepository(),
  categories: new CategoryRepository(),
  incomeSources: new IncomeSourceRepository(),
  settings: new SettingsRepository(),
}

let cachedAnalysis: { key: string; value: InsightAnalysis } | undefined
let nextRepositoryId = 1
const repositoryIds = new WeakMap<object, number>()

export async function getInsightThresholds(
  settings = DEFAULT_INSIGHT_REPOSITORIES.settings,
): Promise<InsightThresholds> {
  const stored = await settings.get(INSIGHT_THRESHOLDS_SETTING_KEY)
  if (stored === undefined) return { ...DEFAULT_INSIGHT_THRESHOLDS }
  return validateInsightThresholds(stored)
}

export async function saveInsightThresholds(
  thresholds: InsightThresholds,
  settings = DEFAULT_INSIGHT_REPOSITORIES.settings,
): Promise<void> {
  const validated = validateInsightThresholds(thresholds)
  await settings.set(INSIGHT_THRESHOLDS_SETTING_KEY, validated)
  cachedAnalysis = undefined
}

export function validateInsightThresholds(
  value: unknown,
): InsightThresholds {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('消费洞察阈值配置格式无效')
  }

  const candidate = value as Record<string, unknown>
  const fields: Array<keyof InsightThresholds> = [
    'expenseChangePercent',
    'categorySharePercent',
    'categoryGrowthPercent',
  ]
  for (const field of fields) {
    const threshold = candidate[field]
    if (
      typeof threshold !== 'number' ||
      !Number.isFinite(threshold) ||
      threshold < 0 ||
      threshold > 1000
    ) {
      throw new RangeError(`消费洞察阈值 ${field} 必须在 0 到 1000 之间`)
    }
  }

  return {
    expenseChangePercent: candidate.expenseChangePercent as number,
    categorySharePercent: candidate.categorySharePercent as number,
    categoryGrowthPercent: candidate.categoryGrowthPercent as number,
  }
}

export async function getConsumptionInsights(
  repositories: InsightRepositories = DEFAULT_INSIGHT_REPOSITORIES,
  now = new Date(),
): Promise<InsightAnalysis> {
  const today = getCurrentLocalDate(now)
  const month = today.slice(0, 7)
  const thresholds = await getInsightThresholds(repositories.settings)
  const cacheKey = [
    getInsightCacheRevision(),
    month,
    JSON.stringify(thresholds),
    repositoryId(repositories.transactions),
    repositoryId(repositories.categories),
    repositoryId(repositories.incomeSources),
  ].join('|')
  if (cachedAnalysis?.key === cacheKey) return cachedAnalysis.value

  const [transactions, expenseCategories, incomeSources] = await Promise.all([
    repositories.transactions.listActive(),
    repositories.categories.listByType('expense', false),
    repositories.incomeSources.list(false),
  ])
  const dataMonths = new Set(
    transactions.map((transaction) => transaction.transactionDate.slice(0, 7)),
  )
  if (dataMonths.size < 2) {
    const analysis: InsightAnalysis = {
      month,
      insufficientData: true,
      dataMonthsFound: dataMonths.size,
      items: [],
    }
    cachedAnalysis = { key: cacheKey, value: analysis }
    return analysis
  }

  const categoriesById = new Map(
    expenseCategories.map((category) => [category.id, category]),
  )
  const sourcesById = new Map(
    incomeSources.map((source) => [source.id, source]),
  )
  const currentMonth = month
  const previousMonth = addMonths(month, -1)
  const current = transactions.filter(
    (transaction) => transaction.transactionDate.slice(0, 7) === currentMonth,
  )
  const previous = transactions.filter(
    (transaction) => transaction.transactionDate.slice(0, 7) === previousMonth,
  )
  const currentExpenses = current.filter((transaction) => transaction.type === 'expense')
  const previousExpenses = previous.filter((transaction) => transaction.type === 'expense')
  const currentIncome = current.filter((transaction) => transaction.type === 'income')
  const previousIncome = previous.filter((transaction) => transaction.type === 'income')
  const currentExpenseTotal = sum(currentExpenses)
  const previousExpenseTotal = sum(previousExpenses)
  const currentIncomeTotal = sum(currentIncome)
  const previousIncomeTotal = sum(previousIncome)
  const monthStart = `${currentMonth}-01`
  const monthEnd = lastDayOfMonth(currentMonth)
  const items: InsightItem[] = []

  if (
    previousExpenseTotal > 0 &&
    currentExpenseTotal !== previousExpenseTotal
  ) {
    const change = percentChange(currentExpenseTotal, previousExpenseTotal)
    if (Math.abs(change) >= thresholds.expenseChangePercent) {
      items.push({
        id: 'R1',
        ruleId: 'R1',
        text: `本月支出较上月${change > 0 ? '增加' : '减少'}${formatPercent(Math.abs(change))}%，建议关注消费变化。`,
        target: {
          path: '/expenses',
          query: { range: '6-months' },
        },
      })
    }
  }

  const currentExpenseByCategory = groupByCategory(currentExpenses)
  const previousExpenseByCategory = groupByCategory(previousExpenses)
  const categoryRanks = [...currentExpenseByCategory.entries()].sort(
    (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
  )
  const topCategory = categoryRanks[0]
  if (topCategory && currentExpenseTotal > 0) {
    const category = categoriesById.get(topCategory[0])
    const share = (topCategory[1] / currentExpenseTotal) * 100
    if (category && share >= thresholds.categorySharePercent) {
      items.push({
        id: `R2-${category.id}`,
        ruleId: 'R2',
        text: `${category.name}占本月总支出的${formatPercent(share)}%，是本月支出最高的类别。`,
        entityIcon: category.icon,
        target: billsTarget('expense', monthStart, monthEnd, {
          categoryId: category.id,
        }),
      })
    }
  }

  for (const [categoryId, currentAmount] of categoryRanks) {
    const previousAmount = previousExpenseByCategory.get(categoryId) ?? 0
    const category = categoriesById.get(categoryId)
    if (!category || previousAmount <= 0 || currentAmount <= previousAmount) continue
    const growth = percentChange(currentAmount, previousAmount)
    if (growth >= thresholds.categoryGrowthPercent) {
      items.push({
        id: `R3-${categoryId}`,
        ruleId: 'R3',
        text: `本月${category.name}支出较上月增加${formatPercent(growth)}%，可以进一步查看相关账单。`,
        entityIcon: category.icon,
        target: billsTarget('expense', monthStart, monthEnd, {
          categoryId,
        }),
      })
    }
  }

  if (
    previousIncomeTotal > 0 &&
    currentIncomeTotal !== previousIncomeTotal
  ) {
    const change = percentChange(currentIncomeTotal, previousIncomeTotal)
    if (Math.abs(change) >= 10) {
      items.push({
        id: 'R4',
        ruleId: 'R4',
        text: `本月总收入较上月${change > 0 ? '增加' : '减少'}${formatPercent(Math.abs(change))}%。`,
        target: {
          path: '/income',
          query: { range: '6-months' },
        },
      })

      const currentIncomeBySource = groupBySource(currentIncome)
      const previousIncomeBySource = groupBySource(previousIncome)
      const sourceGrowth = [...currentIncomeBySource.entries()]
        .map(([sourceId, amount]) => ({
          sourceId,
          amount: amount - (previousIncomeBySource.get(sourceId) ?? 0),
        }))
        .sort(
          (left, right) =>
            right.amount - left.amount ||
            (left.sourceId ?? '').localeCompare(right.sourceId ?? ''),
        )[0]
      if (sourceGrowth && sourceGrowth.amount > 0) {
        const source = sourceGrowth.sourceId
          ? sourcesById.get(sourceGrowth.sourceId)
          : undefined
        const sourceName = source?.name ?? '未设置渠道'
        items.push({
          id: 'R5',
          ruleId: 'R5',
          text: `收入增长主要来自${sourceName}。`,
          entityIcon: source?.icon,
          target: billsTarget('income', monthStart, monthEnd, {
            sourceId: sourceGrowth.sourceId ?? 'none',
          }),
        })
      }
    }
  }

  const currentSideIncome = groupBySource(
    currentIncome.filter((transaction) =>
      isSideIncomeSource(transaction.incomeSourceId),
    ),
  )
  const previousSideIncome = groupBySource(
    previousIncome.filter((transaction) =>
      isSideIncomeSource(transaction.incomeSourceId),
    ),
  )
  const currentSideSources = sourceEntries(currentSideIncome)
  const previousSideSources = sourceEntries(previousSideIncome)
  const sideSourceIds = new Set([
    ...currentSideSources.map(([sourceId]) => sourceId),
    ...previousSideSources.map(([sourceId]) => sourceId),
  ])
  for (const sourceId of [...sideSourceIds].sort()) {
    const currentAmount = currentSideIncome.get(sourceId) ?? 0
    const previousAmount = previousSideIncome.get(sourceId) ?? 0
    const difference = currentAmount - previousAmount
    if (difference === 0) continue
    const source = sourcesById.get(sourceId)
    const sourceName = source?.name ?? '已删除渠道'
    items.push({
      id: `R6-${sourceId}`,
      ruleId: 'R6',
      text: `本月${sourceName}收入为${formatAmount(currentAmount)}元，较上月${difference > 0 ? '增加' : '减少'}${formatAmount(Math.abs(difference))}元。`,
      entityIcon: source?.icon,
      target: billsTarget('income', monthStart, monthEnd, { sourceId }),
    })
  }

  const currentSideTotal = [...currentSideIncome.values()].reduce(
    (total, amount) => total + amount,
    0,
  )
  if (currentSideTotal > 0) {
    for (const [sourceId, amount] of [...currentSideSources].sort(
      (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
    )) {
      const share = (amount / currentSideTotal) * 100
      if (share < 60) continue
      const source = sourcesById.get(sourceId)
      const sourceName = source?.name ?? '已删除渠道'
      items.push({
        id: `R7-${sourceId}`,
        ruleId: 'R7',
        text: `${sourceName}占副业收入的${formatPercent(share)}%，是当前副业收入的主要来源。`,
        entityIcon: source?.icon,
        target: {
          path: '/income',
          query: { range: '6-months', sourceId },
        },
      })
    }
  }

  const lastFourMonths = Array.from({ length: 4 }, (_, index) =>
    addMonths(currentMonth, index - 3),
  )
  for (const [categoryId, category] of categoriesById) {
    const monthlyAmounts = lastFourMonths.map((monthKey) =>
      sum(
        transactions.filter(
          (transaction) =>
            transaction.type === 'expense' &&
            transaction.categoryId === categoryId &&
            transaction.transactionDate.slice(0, 7) === monthKey,
        ),
      ),
    )
    if (monthlyAmounts.some((amount) => amount <= 0)) continue
    const changes = monthlyAmounts.slice(1).map((amount, index) =>
      percentChange(amount, monthlyAmounts[index]),
    )
    if (changes.every((change) => change >= 5)) {
      const increase = monthlyAmounts[3] - monthlyAmounts[0]
      items.push({
        id: `R8-${categoryId}`,
        ruleId: 'R8',
        text: `${category.name}支出已连续3个月增长，累计增加${formatAmount(increase)}元。`,
        entityIcon: category.icon,
        target: {
          path: '/insights',
          query: {
            range: '12-months',
            focus: 'category-trend',
            categoryId,
          },
        },
      })
    }
  }

  const averageExpense =
    currentExpenses.length > 0
      ? currentExpenseTotal / daysInMonth(currentMonth)
      : 0
  if (averageExpense > 0) {
    const largeTransactions = currentExpenses
      .filter(
        (transaction) =>
          transaction.amount >= averageExpense * 5 &&
          transaction.amount >= 50_000,
      )
      .sort(
        (left, right) =>
          right.amount - left.amount ||
          left.transactionDate.localeCompare(right.transactionDate) ||
          left.id.localeCompare(right.id),
      )
    for (const transaction of largeTransactions) {
      items.push({
        id: `R9-${transaction.id}`,
        ruleId: 'R9',
        text: `本月出现一笔${formatAmount(transaction.amount)}元的大额支出，高于日常水平。`,
        target: billsTarget('expense', monthStart, monthEnd, {
          transactionId: transaction.id,
        }),
      })
    }
  }

  const lastThreeMonths = Array.from({ length: 3 }, (_, index) =>
    addMonths(currentMonth, index - 2),
  )
  const recurringGroups = findRecurringExpenses(
    transactions,
    lastThreeMonths,
  )
  for (const match of recurringGroups) {
    const category = categoriesById.get(match.categoryId)
    if (!category) continue
    items.push({
      id: `R10-${match.categoryId}`,
      ruleId: 'R10',
      text: `检测到${category.name}可能是固定支出，每月约${formatAmount(match.averageAmount)}元。`,
      entityIcon: category.icon,
      target: billsTarget(
        'expense',
        `${lastThreeMonths[0]}-01`,
        lastDayOfMonth(lastThreeMonths[2]),
        { categoryId: match.categoryId },
      ),
    })
  }

  const ruleOrder: Record<InsightRuleId, number> = {
    R1: 1,
    R2: 2,
    R3: 3,
    R4: 4,
    R5: 5,
    R6: 6,
    R7: 7,
    R8: 8,
    R9: 9,
    R10: 10,
  }
  items.sort(
    (left, right) =>
      ruleOrder[left.ruleId] - ruleOrder[right.ruleId] ||
      left.id.localeCompare(right.id),
  )
  const analysis: InsightAnalysis = {
    month,
    insufficientData: false,
    dataMonthsFound: dataMonths.size,
    items: items.slice(0, 8),
  }
  cachedAnalysis = { key: cacheKey, value: analysis }
  return analysis
}

export async function getExpenseCategoryTrend(
  categoryId: string,
  repositories: InsightRepositories = DEFAULT_INSIGHT_REPOSITORIES,
  now = new Date(),
): Promise<CategoryExpenseTrend | undefined> {
  const today = getCurrentLocalDate(now)
  const currentMonth = today.slice(0, 7)
  const months = Array.from({ length: 4 }, (_, index) =>
    addMonths(currentMonth, index - 3),
  )
  const [category, transactions] = await Promise.all([
    repositories.categories.getById(categoryId),
    repositories.transactions.listActive(),
  ])
  if (!category || category.type !== 'expense') return undefined

  return {
    category,
    points: months.map((month) => ({
      month,
      amount: sum(
        transactions.filter(
          (transaction) =>
            transaction.type === 'expense' &&
            transaction.categoryId === categoryId &&
            transaction.transactionDate.slice(0, 7) === month,
        ),
      ),
    })),
  }
}

function findRecurringExpenses(
  transactions: Transaction[],
  months: string[],
): Array<{ categoryId: string; averageAmount: number }> {
  const groups = new Map<string, Map<string, Transaction[]>>()
  for (const transaction of transactions) {
    if (
      transaction.type !== 'expense' ||
      !months.includes(transaction.transactionDate.slice(0, 7))
    ) {
      continue
    }
    const month = transaction.transactionDate.slice(0, 7)
    const categoryMonths = groups.get(transaction.categoryId) ?? new Map()
    const monthTransactions = categoryMonths.get(month) ?? []
    monthTransactions.push(transaction)
    categoryMonths.set(month, monthTransactions)
    groups.set(transaction.categoryId, categoryMonths)
  }

  const matches: Array<{ categoryId: string; averageAmount: number }> = []
  for (const [categoryId, categoryMonths] of groups) {
    if (months.some((month) => !categoryMonths.has(month))) continue
    const selected = months.map((month) =>
      [...(categoryMonths.get(month) ?? [])].sort(
        (left, right) => left.amount - right.amount || left.id.localeCompare(right.id),
      ),
    )
    const candidates = selected[0]
    const match = candidates?.find((candidate) =>
      selected.slice(1).every((monthTransactions) =>
        monthTransactions.some((transaction) => amountsWithinFivePercent(
          candidate.amount,
          transaction.amount,
        )),
      ),
    )
    if (!match) continue

    const matchedAmounts = selected.map(
      (monthTransactions) =>
        monthTransactions.find((transaction) =>
          amountsWithinFivePercent(match.amount, transaction.amount),
        )?.amount ?? match.amount,
    )
    matches.push({
      categoryId,
      averageAmount: Math.round(
        matchedAmounts.reduce((total, amount) => total + amount, 0) /
          matchedAmounts.length,
      ),
    })
  }
  return matches
}

function amountsWithinFivePercent(left: number, right: number): boolean {
  return Math.abs(left - right) / left <= 0.05
}

function groupByCategory(transactions: Transaction[]): Map<string, number> {
  const groups = new Map<string, number>()
  for (const transaction of transactions) {
    groups.set(
      transaction.categoryId,
      (groups.get(transaction.categoryId) ?? 0) + transaction.amount,
    )
  }
  return groups
}

function groupBySource(
  transactions: Transaction[],
): Map<string | null, number> {
  const groups = new Map<string | null, number>()
  for (const transaction of transactions) {
    const sourceId = transaction.incomeSourceId ?? null
    groups.set(sourceId, (groups.get(sourceId) ?? 0) + transaction.amount)
  }
  return groups
}

function sourceEntries(
  groups: Map<string | null, number>,
): Array<[string, number]> {
  return [...groups.entries()].filter(
    (entry): entry is [string, number] => entry[0] !== null,
  )
}

function sum(transactions: Transaction[]): number {
  return transactions.reduce((total, transaction) => {
    const result = total + transaction.amount
    if (!Number.isSafeInteger(result)) {
      throw new RangeError('消费洞察金额合计超出安全整数范围')
    }
    return result
  }, 0)
}

function percentChange(current: number, previous: number): number {
  return ((current - previous) / previous) * 100
}

function formatPercent(value: number): string {
  return value.toFixed(2)
}

function formatAmount(amount: number): string {
  return (amount / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function billsTarget(
  type: TransactionType,
  startDate: string,
  endDate: string,
  extra: Record<string, string> = {},
): InsightTarget {
  return {
    path: '/bills',
    query: { type, startDate, endDate, ...extra },
  }
}

function repositoryId(repository: object): number {
  let id = repositoryIds.get(repository)
  if (id === undefined) {
    id = nextRepositoryId
    nextRepositoryId += 1
    repositoryIds.set(repository, id)
  }
  return id
}

function addMonths(month: string, delta: number): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const date = new Date(year, monthNumber - 1 + delta, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function lastDayOfMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const date = new Date(year, monthNumber, 0)
  return `${month}-${String(date.getDate()).padStart(2, '0')}`
}

function daysInMonth(month: string): number {
  return Number(lastDayOfMonth(month).slice(-2))
}
