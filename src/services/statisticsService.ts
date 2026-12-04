import type {
  Category,
  IncomeCategoryGroup,
  IncomeSource,
  IncomeTarget,
  IncomeTargetType,
  Transaction,
} from '../database/types'
import { CategoryRepository } from '../repositories/categoryRepository'
import { IncomeSourceRepository } from '../repositories/incomeSourceRepository'
import { IncomeTargetRepository } from '../repositories/incomeTargetRepository'
import { TransactionRepository } from '../repositories/transactionRepository'
import { getCurrentLocalDate } from './transactionService'

export type StatisticsRange =
  | 'day'
  | 'week'
  | 'month'
  | 'year'
  | 'custom'
  | '1-month'
  | '3-months'
  | '6-months'
  | '12-months'
  | '24-months'

export interface StatisticsPeriod {
  startDate: string
  endDate: string
  comparisonStartDate: string
  comparisonEndDate: string
  days: number
  comparisonDays: number
}

export interface StatisticsRepositories {
  transactions: TransactionRepository
  categories: CategoryRepository
  incomeSources: IncomeSourceRepository
  incomeTargets: IncomeTargetRepository
}

export interface StatisticsGroup {
  id: string
  name: string
  icon: string
  amount: number
  count: number
  share: number | undefined
  changeRate?: number
  hasComparison?: boolean
}

export interface CategoryTrendPoint {
  label: string
  startDate: string
  endDate: string
  amount: number
}

export interface CategoryStatistics {
  category: Category
  sourceName?: string
  categories: Category[]
  period: StatisticsPeriod
  total: number
  count: number
  share: number | undefined
  averageAmount: number | undefined
  dailyAverage: number
  previousTotal: number
  changeRate: number | undefined
  trendGranularity: 'day' | 'week' | 'month'
  trend: CategoryTrendPoint[]
}

export interface MonthTrendPoint {
  month: string
  startDate: string
  endDate: string
  income: number
  expense: number
}

export interface DayTrendPoint {
  date: string
  amount: number
}

export interface WeekTrendPoint {
  weekYear: number
  weekNumber: number
  label: string
  startDate: string
  endDate: string
  amount: number
}

export interface ExpenseTrendPoint {
  label: string
  startDate: string
  endDate: string
  amount: number
}

export interface OverviewStatistics {
  period: StatisticsPeriod
  income: number
  expense: number
  balance: number
  expenseIncomeRatio: number | undefined
  incomeChangeRate: number | undefined
  expenseChangeRate: number | undefined
  averageDailyExpense: number
  averageMonthlyIncome: number | undefined
  monthsWithIncome: number
  incomeCategoryOptions: Category[]
  expenseCategoryOptions: Category[]
  incomeCategories: StatisticsGroup[]
  incomeSources: StatisticsGroup[]
  expenseCategories: StatisticsGroup[]
  monthlyTrend: MonthTrendPoint[]
  dailyExpenseTrend: DayTrendPoint[]
  weeklyExpenseTrend: WeekTrendPoint[]
  tenDayExpenseTrend: ExpenseTrendPoint[]
  yearlyExpenseTrend: ExpenseTrendPoint[]
  highestExpense: Transaction | undefined
  expenseCount: number
  yearToDateIncome: number
  highestIncomeMonth: { month: string; amount: number } | undefined
}

export interface SideIncomeSourceStatistics {
  source: IncomeSource
  currentMonth: number
  yearToDate: number
  allTime: number
  monthlyAverage: number | undefined
  highestMonth: { month: string; amount: number } | undefined
  monthChangeRate: number | undefined
  periodAmount: number
  categories: StatisticsGroup[]
  historicalCategories: StatisticsGroup[]
}

export interface SideIncomeStatistics {
  period: StatisticsPeriod
  currentMonth: number
  previousMonth: number
  periodAmount: number
  yearToDate: number
  allTime: number
  /** 所选周期的全部收入（含基础收入、其他收入与副业收入） */
  periodTotalIncome: number
  /** 所选周期全部收入较上期的变化率 */
  periodTotalChangeRate: number | undefined
  /** 本年度全部收入累计 */
  yearToDateTotalIncome: number
  /** 历史全部收入累计 */
  allTimeTotalIncome: number
  shareOfTotalIncome: number | undefined
  monthChangeRate: number | undefined
  periodChangeRate: number | undefined
  monthlyTrend: Array<{
    month: string
    startDate: string
    endDate: string
    amount: number
    sources: Record<string, number>
  }>
  incomeCategoryOptions: Category[]
  incomeGroups: StatisticsGroup[]
  incomeCategories: StatisticsGroup[]
  categories: StatisticsGroup[]
  sources: SideIncomeSourceStatistics[]
}

export interface IncomeTargetProgress {
  month: string
  type: IncomeTargetType
  target: IncomeTarget | undefined
  targetAmount: number | undefined
  actualAmount: number
  completionRate: number | undefined
  isInherited: boolean
}

export interface IncomeTargetHistoryItem extends IncomeTargetProgress {
  explicitlySet: boolean
}

export const DEFAULT_STATISTICS_REPOSITORIES: StatisticsRepositories = {
  transactions: new TransactionRepository(),
  categories: new CategoryRepository(),
  incomeSources: new IncomeSourceRepository(),
  incomeTargets: new IncomeTargetRepository(),
}

export function resolveStatisticsPeriod(
  range: StatisticsRange,
  customRange?: { startDate: string; endDate: string },
  now = new Date(),
): StatisticsPeriod {
  const today = getCurrentLocalDate(now)
  let startDate: string
  let endDate: string
  let comparisonStartDate: string
  let comparisonEndDate: string

  // Calendar-aligned ranges
  if (range === 'day') {
    startDate = today
    endDate = today
    comparisonEndDate = addDays(today, -1)
    comparisonStartDate = comparisonEndDate
  } else if (range === 'week') {
    const dayIndex = now.getDay()
    const offsetToMonday = (dayIndex + 6) % 7
    const monday = addDays(today, -offsetToMonday)
    startDate = monday
    endDate = addDays(monday, 6)
    comparisonEndDate = addDays(monday, -1)
    comparisonStartDate = addDays(comparisonEndDate, -6)
  } else if (range === 'month') {
    const [year, month] = today.split('-').map(Number)
    const firstDay = `${year}-${String(month).padStart(2, '0')}-01`
    const lastDay = lastDayOfMonth(`${year}-${String(month).padStart(2, '0')}`)
    startDate = firstDay
    endDate = lastDay
    // Previous month comparison
    const prevMonthDate = new Date(year, month - 2, 1)
    const prevMonth = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`
    comparisonStartDate = `${prevMonth}-01`
    comparisonEndDate = lastDayOfMonth(prevMonth)
  } else if (range === 'year') {
    const year = today.slice(0, 4)
    startDate = `${year}-01-01`
    endDate = `${year}-12-31`
    comparisonStartDate = `${Number(year) - 1}-01-01`
    comparisonEndDate = `${Number(year) - 1}-12-31`
  } else if (range === 'custom' && customRange) {
    if (
      !isValidDateString(customRange.startDate) ||
      !isValidDateString(customRange.endDate) ||
      customRange.startDate > customRange.endDate
    ) {
      throw new Error('自定义统计范围无效')
    }
    startDate = customRange.startDate
    endDate = customRange.endDate
    const days = daysBetween(startDate, endDate) + 1
    comparisonEndDate = addDays(startDate, -1)
    comparisonStartDate = addDays(comparisonEndDate, -days + 1)
  } else {
    // Rolling month-based ranges (for Insight page)
    const monthCount =
      range === '1-month' ? 1
      : range === '3-months' ? 3
      : range === '6-months' ? 6
      : range === '12-months' ? 12
      : 24 // '24-months'

    endDate = today
    startDate = addDays(today, -monthCount * 30 + 1)
    const comparisonDays = daysBetween(startDate, endDate) + 1
    comparisonEndDate = addDays(startDate, -1)
    comparisonStartDate = addDays(comparisonEndDate, -comparisonDays + 1)
    return {
      startDate,
      endDate,
      comparisonStartDate,
      comparisonEndDate,
      days: comparisonDays,
      comparisonDays,
    }
  }

  const days = daysBetween(startDate, endDate) + 1
  const comparisonDays = daysBetween(comparisonStartDate, comparisonEndDate) + 1
  return {
    startDate,
    endDate,
    comparisonStartDate,
    comparisonEndDate,
    days,
    comparisonDays,
  }
}

export async function getOverviewStatistics(
  range: StatisticsRange = '1-month',
  customRange?: { startDate: string; endDate: string },
  repositories: StatisticsRepositories = DEFAULT_STATISTICS_REPOSITORIES,
  now = new Date(),
  comparisonRange?: { startDate: string; endDate: string },
): Promise<OverviewStatistics> {
  const basePeriod = resolveStatisticsPeriod(range, customRange, now)
  // 年度报告等场景需要严格的整年对整年，允许显式指定对比区间
  const period: StatisticsPeriod = comparisonRange
    ? {
        ...basePeriod,
        comparisonStartDate: comparisonRange.startDate,
        comparisonEndDate: comparisonRange.endDate,
        comparisonDays:
          daysBetween(comparisonRange.startDate, comparisonRange.endDate) + 1,
      }
    : basePeriod
  const data = await loadData(repositories)
  const currentTransactions = withinPeriod(data.transactions, period.startDate, period.endDate)
  const previousTransactions = withinPeriod(
    data.transactions,
    period.comparisonStartDate,
    period.comparisonEndDate,
  )
  const previousIncomeTransactions = previousTransactions.filter(
    (transaction) => transaction.type === 'income',
  )
  const previousExpenseTransactions = previousTransactions.filter(
    (transaction) => transaction.type === 'expense',
  )
  const incomeTransactions = currentTransactions.filter(
    (transaction) => transaction.type === 'income',
  )
  const expenseTransactions = currentTransactions.filter(
    (transaction) => transaction.type === 'expense',
  )
  const income = sum(incomeTransactions)
  const expense = sum(expenseTransactions)
  const previousIncome = sum(
    previousTransactions.filter((transaction) => transaction.type === 'income'),
  )
  const previousExpense = sum(
    previousTransactions.filter((transaction) => transaction.type === 'expense'),
  )
  const incomeMonths = aggregateByMonth(incomeTransactions)
  const monthRanges = limitMonthRanges(
    getMonthRanges(period.startDate, period.endDate),
    range,
  )
  const monthlyTrend = monthRanges.map(({ month, startDate, endDate }) => {
    const transactions = withinPeriod(data.transactions, startDate, endDate)
    return {
      month,
      startDate,
      endDate,
      income: sum(transactions.filter((transaction) => transaction.type === 'income')),
      expense: sum(transactions.filter((transaction) => transaction.type === 'expense')),
    }
  })
  const year = getCurrentLocalDate(now).slice(0, 4)
  const currentMonth = getCurrentLocalDate(now).slice(0, 7)
  const currentMonthStart = `${currentMonth}-01`
  const currentMonthEnd = lastDayOfMonth(currentMonth)
  const yearStart = `${year}-01-01`
  const yearEnd = `${year}-12-31`
  const allExpenseTransactions = data.transactions.filter(
    (transaction) => transaction.type === 'expense',
  )
  const currentMonthExpenseTransactions = withinPeriod(
    allExpenseTransactions,
    currentMonthStart,
    currentMonthEnd,
  )
  const yearExpenseTransactions = withinPeriod(
    allExpenseTransactions,
    yearStart,
    yearEnd,
  )
  const yearToDateIncome = sum(
    data.transactions.filter(
      (transaction) =>
        transaction.type === 'income' &&
        transaction.transactionDate >= `${year}-01-01` &&
        transaction.transactionDate <= getCurrentLocalDate(now),
    ),
  )

  return {
    period,
    income,
    expense,
    balance: addSafe(income, -expense),
    expenseIncomeRatio: ratio(expense, income),
    incomeChangeRate: changeRate(income, previousIncome),
    expenseChangeRate: changeRate(expense, previousExpense),
    averageDailyExpense: expense / period.days,
    averageMonthlyIncome:
      incomeMonths.size === 0 ? undefined : income / incomeMonths.size,
    monthsWithIncome: incomeMonths.size,
    incomeCategoryOptions: data.categories.filter(
      ({ type }) => type === 'income',
    ),
    expenseCategoryOptions: data.categories.filter(
      ({ type }) => type === 'expense',
    ),
    incomeCategories: aggregateGroups(
      incomeTransactions,
      data.categoriesById,
      data.sourcesById,
      income,
      'category',
      previousIncomeTransactions,
    ),
    incomeSources: aggregateGroups(
      incomeTransactions,
      data.categoriesById,
      data.sourcesById,
      income,
      'source',
      previousIncomeTransactions,
    ),
    expenseCategories: aggregateGroups(
      expenseTransactions,
      data.categoriesById,
      data.sourcesById,
      expense,
      'category',
      previousExpenseTransactions,
    ),
    monthlyTrend,
    dailyExpenseTrend: buildDailyTrend(
      withinPeriod(expenseTransactions, period.startDate, period.endDate),
      period.startDate,
      period.endDate,
    ),
    weeklyExpenseTrend: buildWeeklyTrend(
      data.transactions,
      period.startDate,
      period.endDate,
    ),
    tenDayExpenseTrend: buildTenDayExpenseTrend(
      currentMonthExpenseTransactions,
      currentMonthStart,
      currentMonthEnd,
    ),
    yearlyExpenseTrend: getMonthRanges(yearStart, yearEnd).map(
      ({ month, startDate, endDate }) => ({
        label: `${Number(month.slice(5))}月`,
        startDate,
        endDate,
        amount: sum(
          withinPeriod(yearExpenseTransactions, startDate, endDate),
        ),
      }),
    ),
    highestExpense: expenseTransactions.reduce<Transaction | undefined>(
      (highest, transaction) =>
        !highest || transaction.amount > highest.amount ? transaction : highest,
      undefined,
    ),
    expenseCount: expenseTransactions.length,
    yearToDateIncome,
    highestIncomeMonth: highestMonth(incomeMonths),
  }
}

export async function getLastMonthsTrend(
  monthCount = 6,
  repositories: StatisticsRepositories = DEFAULT_STATISTICS_REPOSITORIES,
  now = new Date(),
): Promise<MonthTrendPoint[]> {
  const data = await loadData(repositories)
  const today = getCurrentLocalDate(now)
  const currentMonth = today.slice(0, 7)
  const startMonth = addMonths(currentMonth, -(monthCount - 1))
  const startDate = `${startMonth}-01`
  const endDate = today
  const ranges = getMonthRanges(startDate, endDate)
  return ranges.map(({ month, startDate, endDate }) => {
    const transactions = withinPeriod(data.transactions, startDate, endDate)
    return {
      month,
      startDate,
      endDate,
      income: sum(transactions.filter((t) => t.type === 'income')),
      expense: sum(transactions.filter((t) => t.type === 'expense')),
    }
  })
}

export async function getCategoryStatistics(
  categoryId: string,
  range: StatisticsRange = '1-month',
  customRange?: { startDate: string; endDate: string },
  repositories: StatisticsRepositories = DEFAULT_STATISTICS_REPOSITORIES,
  now = new Date(),
): Promise<CategoryStatistics | undefined> {
  const period = resolveStatisticsPeriod(range, customRange, now)
  const data = await loadData(repositories)
  const category = data.categoriesById.get(categoryId)
  if (!category) return undefined
  const sourceName =
    category.sourceId == null
      ? undefined
      : data.sourcesById.get(category.sourceId)?.name
  if (category.sourceId != null && !sourceName) {
    throw new Error(`分类 ${category.id} 关联的收入渠道不存在`)
  }

  const currentTransactions = withinPeriod(
    data.transactions,
    period.startDate,
    period.endDate,
  )
  const previousTransactions = withinPeriod(
    data.transactions,
    period.comparisonStartDate,
    period.comparisonEndDate,
  )
  const matchingCategory = (transaction: Transaction) =>
    transaction.type === category.type &&
    transaction.categoryId === category.id
  const currentTypeTransactions = currentTransactions.filter(
    (transaction) => transaction.type === category.type,
  )
  const categoryTransactions = currentTransactions.filter(matchingCategory)
  const previousCategoryTransactions = previousTransactions.filter(matchingCategory)
  const total = sum(categoryTransactions)
  const previousTotal = sum(previousCategoryTransactions)
  const trendGranularity = getCategoryTrendGranularity(range, period.days)
  const trend = getCategoryTrendBuckets(
    period.startDate,
    period.endDate,
    trendGranularity,
  ).map((bucket) => ({
    ...bucket,
    amount: sum(
      categoryTransactions.filter(
        (transaction) =>
          transaction.transactionDate >= bucket.startDate &&
          transaction.transactionDate <= bucket.endDate,
      ),
    ),
  }))

  return {
    category,
    sourceName,
    categories: data.categories
      .filter(({ type }) => type === category.type)
      .sort(
        (left, right) =>
          left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
      ),
    period,
    total,
    count: categoryTransactions.length,
    share: ratio(total, sum(currentTypeTransactions)),
    averageAmount:
      categoryTransactions.length === 0
        ? undefined
        : total / categoryTransactions.length,
    dailyAverage: total / period.days,
    previousTotal,
    changeRate: changeRate(total, previousTotal),
    trendGranularity,
    trend,
  }
}

export async function getSideIncomeStatistics(
  range: StatisticsRange = '1-month',
  customRange?: { startDate: string; endDate: string },
  repositories: StatisticsRepositories = DEFAULT_STATISTICS_REPOSITORIES,
  now = new Date(),
): Promise<SideIncomeStatistics> {
  const period = resolveStatisticsPeriod(range, customRange, now)
  const data = await loadData(repositories)
  const today = getCurrentLocalDate(now)
  const currentMonth = today.slice(0, 7)
  const previousMonth = addMonths(currentMonth, -1)
  const currentMonthIncome = withinPeriod(
    data.transactions.filter(isSideIncome),
    `${currentMonth}-01`,
    lastDayOfMonth(currentMonth),
  )
  const previousMonthIncome = withinPeriod(
    data.transactions.filter(isSideIncome),
    `${previousMonth}-01`,
    lastDayOfMonth(previousMonth),
  )
  const previousPeriodSideIncome = withinPeriod(
    data.transactions.filter(isSideIncome),
    period.comparisonStartDate,
    period.comparisonEndDate,
  )
  const yearToDate = sum(
    data.transactions.filter(
      (transaction) =>
        isSideIncome(transaction) &&
        transaction.transactionDate >= `${today.slice(0, 4)}-01-01` &&
        transaction.transactionDate <= today,
    ),
  )
  const allSideIncome = data.transactions.filter(isSideIncome)
  const allTime = sum(allSideIncome)
  const allIncomeTransactions = data.transactions.filter(
    (transaction) => transaction.type === 'income',
  )
  const yearToDateTotalIncome = sum(
    allIncomeTransactions.filter(
      (transaction) =>
        transaction.transactionDate >= `${today.slice(0, 4)}-01-01` &&
        transaction.transactionDate <= today,
    ),
  )
  const allTimeTotalIncome = sum(allIncomeTransactions)
  const periodIncome = withinPeriod(data.transactions, period.startDate, period.endDate)
  const periodSideIncome = periodIncome.filter(isSideIncome)
  const previousPeriodIncome = withinPeriod(
    data.transactions,
    period.comparisonStartDate,
    period.comparisonEndDate,
  ).filter((transaction) => transaction.type === 'income')
  const periodIncomeTransactions = periodIncome.filter(
    (transaction) => transaction.type === 'income',
  )
  const monthRanges = limitMonthRanges(
    getMonthRanges(period.startDate, period.endDate),
    range,
  )
  const monthlyTrend = monthRanges.map(({ month, startDate, endDate }) => {
    const monthTransactions = withinPeriod(
      periodIncomeTransactions,
      startDate,
      endDate,
    )
    const sources: Record<string, number> = {}
    for (const transaction of monthTransactions) {
      // 副业收入只统计公众号与知乎平台两个渠道
      if (!isSideIncomeSource(transaction.incomeSourceId)) continue
      const key = transaction.incomeSourceId as string
      sources[key] = addSafe(sources[key] ?? 0, transaction.amount)
    }
    return {
      month,
      startDate,
      endDate,
      amount: Object.values(sources).reduce((total, value) => addSafe(total, value), 0),
      sources,
    }
  })
  const sourcesWithIncome = new Set(
    allSideIncome.map((transaction) => transaction.incomeSourceId as string),
  )
  const sources = data.incomeSources
    .filter((source) => source.isActive || sourcesWithIncome.has(source.id))
    .map((source) => {
      const sourceAll = allSideIncome.filter(
        (transaction) => transaction.incomeSourceId === source.id,
      )
      const sourceCurrentMonth = currentMonthIncome.filter(
        (transaction) => transaction.incomeSourceId === source.id,
      )
      const sourcePreviousMonth = previousMonthIncome.filter(
        (transaction) => transaction.incomeSourceId === source.id,
      )
      const sourceYear = yearToDateTransactions(data.transactions, source.id, today)
      const sourceMonths = aggregateByMonth(sourceAll)
      const selectedSourceTransactions = periodSideIncome.filter(
        (transaction) => transaction.incomeSourceId === source.id,
      )
      const previousSourceTransactions = previousPeriodSideIncome.filter(
        (transaction) => transaction.incomeSourceId === source.id,
      )
      return {
        source,
        currentMonth: sum(sourceCurrentMonth),
        yearToDate: sum(sourceYear),
        allTime: sum(sourceAll),
        monthlyAverage:
          sourceMonths.size === 0
            ? undefined
            : sum(sourceAll) / sourceMonths.size,
        highestMonth: highestMonth(sourceMonths),
        monthChangeRate: changeRate(sum(sourceCurrentMonth), sum(sourcePreviousMonth)),
        periodAmount: sum(selectedSourceTransactions),
        categories: aggregateGroups(
          selectedSourceTransactions,
          data.categoriesById,
          data.sourcesById,
          sum(selectedSourceTransactions),
          'category',
          previousSourceTransactions,
        ),
        historicalCategories: aggregateGroups(
          sourceAll,
          data.categoriesById,
          data.sourcesById,
          sum(sourceAll),
          'category',
        ),
      }
    })
    .sort((left, right) => right.allTime - left.allTime)
  return {
    period,
    currentMonth: sum(currentMonthIncome),
    previousMonth: sum(previousMonthIncome),
    periodAmount: sum(periodSideIncome),
    yearToDate,
    allTime,
    periodTotalIncome: sum(periodIncomeTransactions),
    periodTotalChangeRate: changeRate(
      sum(periodIncomeTransactions),
      sum(previousPeriodIncome),
    ),
    yearToDateTotalIncome,
    allTimeTotalIncome,
    shareOfTotalIncome: ratio(sum(currentMonthIncome), sum(
      data.transactions.filter(
        (transaction) =>
          transaction.type === 'income' &&
          transaction.transactionDate >= `${currentMonth}-01` &&
          transaction.transactionDate <= lastDayOfMonth(currentMonth),
      ),
    )),
    monthChangeRate: changeRate(sum(currentMonthIncome), sum(previousMonthIncome)),
    periodChangeRate: changeRate(
      sum(periodSideIncome),
      sum(previousPeriodSideIncome),
    ),
    monthlyTrend,
    incomeCategoryOptions: data.categories.filter(
      ({ type }) => type === 'income',
    ),
    incomeGroups: aggregateByIncomeGroup(
      periodIncomeTransactions,
      data.categoriesById,
      sum(periodIncomeTransactions),
    ),
    incomeCategories: aggregateGroups(
      periodIncomeTransactions,
      data.categoriesById,
      data.sourcesById,
      sum(periodIncomeTransactions),
      'category',
      previousPeriodIncome,
      false,
    ),
    categories: aggregateGroups(
      periodSideIncome,
      data.categoriesById,
      data.sourcesById,
      sum(periodSideIncome),
      'category',
      previousPeriodSideIncome,
    ),
    sources,
  }
}

export async function getIncomeTargetProgress(
  month: string,
  type: IncomeTargetType,
  repositories: StatisticsRepositories = DEFAULT_STATISTICS_REPOSITORIES,
): Promise<IncomeTargetProgress> {
  validateMonth(month)
  const [transactions, target, incomeCategories] = await Promise.all([
    repositories.transactions.listActive(),
    repositories.incomeTargets.getForMonth(month, type),
    repositories.categories.listByType('income', false),
  ])
  const refundCategoryIds = getRefundCategoryIds(incomeCategories)
  return makeTargetProgress(month, type, transactions, target, refundCategoryIds)
}

export async function getIncomeTargetHistory(
  type: IncomeTargetType,
  repositories: StatisticsRepositories = DEFAULT_STATISTICS_REPOSITORIES,
  now = new Date(),
  monthsBack = 12,
): Promise<IncomeTargetHistoryItem[]> {
  if (!Number.isInteger(monthsBack) || monthsBack < 1 || monthsBack > 120) {
    throw new RangeError('目标历史月份数必须为 1 到 120 之间的整数')
  }
  const currentMonth = getCurrentLocalDate(now).slice(0, 7)
  const candidates = Array.from({ length: monthsBack }, (_, index) =>
    addMonths(currentMonth, -index),
  )
  const [transactions, targets, incomeCategories] = await Promise.all([
    repositories.transactions.listActive(),
    repositories.incomeTargets.list(type),
    repositories.categories.listByType('income', false),
  ])
  const refundCategoryIds = getRefundCategoryIds(incomeCategories)
  const explicitMonths = new Set(targets.map((target) => target.month))
  const entries = candidates.map((month) => {
    const target = targets
      .filter((entry) => entry.month <= month)
      .sort((left, right) => right.month.localeCompare(left.month))[0]
    return {
      ...makeTargetProgress(month, type, transactions, target, refundCategoryIds),
      explicitlySet: explicitMonths.has(month),
    }
  })
  return entries.filter(
    (entry, index) =>
      index === 0 ||
      entry.explicitlySet ||
      hasIncomeInMonth(transactions, entry.month, type, refundCategoryIds),
  )
}

export async function setIncomeTarget(
  month: string,
  type: IncomeTargetType,
  amount: number,
  repository: IncomeTargetRepository = DEFAULT_STATISTICS_REPOSITORIES.incomeTargets,
): Promise<void> {
  validateMonth(month)
  if (type !== 'side' && type !== 'total') {
    throw new RangeError('目标类型无效')
  }
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError('目标金额必须为非负整数分')
  }
  if (amount === 0) {
    await repository.remove(month, type)
    return
  }
  const existing = (await repository.list(type)).find(
    (target) => target.month === month,
  )
  const timestamp = new Date().toISOString()
  await repository.save({
    month,
    type,
    amount,
    createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp,
  })
}

/** 副业收入固定只包含公众号与知乎平台两个渠道。 */
export const SIDE_INCOME_SOURCE_IDS: ReadonlySet<string> = new Set([
  'wechat',
  'zhihu',
])

/** 默认「退款」收入分类的固定 id。 */
export const REFUND_CATEGORY_ID = 'income-refund'

export function isSideIncomeSource(sourceId: string | null | undefined): boolean {
  return sourceId != null && SIDE_INCOME_SOURCE_IDS.has(sourceId)
}

/**
 * 识别应从「月总收入目标完成进度」中排除的退款分类。
 * 以固定 id 为准，名称为「退款」的分类也一并纳入，兼容自定义场景。
 */
function getRefundCategoryIds(categories: Category[]): Set<string> {
  return new Set(
    categories
      .filter(
        (category) =>
          category.type === 'income' &&
          (category.id === REFUND_CATEGORY_ID || category.name === '退款'),
      )
      .map((category) => category.id),
  )
}

/** 判断一笔收入是否计入指定类型的月目标完成进度。 */
function countsTowardIncomeTarget(
  transaction: Transaction,
  type: IncomeTargetType,
  refundCategoryIds: Set<string>,
): boolean {
  if (transaction.type !== 'income') return false
  if (type === 'side') return isSideIncomeSource(transaction.incomeSourceId)
  // 全部收入目标：退款算收入，但不计入完成进度
  return !refundCategoryIds.has(transaction.categoryId)
}

function isSideIncome(transaction: Transaction): boolean {
  return (
    transaction.type === 'income' &&
    isSideIncomeSource(transaction.incomeSourceId)
  )
}

async function loadData(repositories: StatisticsRepositories): Promise<{
  transactions: Transaction[]
  categories: Category[]
  categoriesById: Map<string, Category>
  sourcesById: Map<string, IncomeSource>
  incomeSources: IncomeSource[]
}> {
  const [transactions, incomeCategories, expenseCategories, incomeSources] =
    await Promise.all([
      repositories.transactions.listActive(),
      repositories.categories.listByType('income', false),
      repositories.categories.listByType('expense', false),
      repositories.incomeSources.list(false),
    ])
  return {
    transactions,
    categories: [...incomeCategories, ...expenseCategories],
    categoriesById: new Map(
      [...incomeCategories, ...expenseCategories].map((category) => [
        category.id,
        category,
      ]),
    ),
    sourcesById: new Map(incomeSources.map((source) => [source.id, source])),
    incomeSources,
  }
}

function getCategoryTrendGranularity(
  range: StatisticsRange,
  days: number,
): CategoryStatistics['trendGranularity'] {
  if (range === '12-months' || range === '24-months') return 'month'
  if (range === '6-months') return 'week'
  if (days > 180) return 'month'
  if (days > 31) return 'week'
  return 'day'
}

function getCategoryTrendBuckets(
  startDate: string,
  endDate: string,
  granularity: CategoryStatistics['trendGranularity'],
): CategoryTrendPoint[] {
  if (granularity === 'month') {
    const includeYear = startDate.slice(0, 4) !== endDate.slice(0, 4)
    return getMonthRanges(startDate, endDate).map(
      ({ month, startDate: monthStart, endDate: monthEnd }) => ({
        label: includeYear ? month : month.slice(5),
        startDate: monthStart,
        endDate: monthEnd,
        amount: 0,
      }),
    )
  }

  if (granularity === 'week') {
    const buckets: CategoryTrendPoint[] = []
    const includeYear = startDate.slice(0, 4) !== endDate.slice(0, 4)
    let monday = startOfIsoWeek(startDate)
    while (monday <= endDate) {
      const sunday = addDays(monday, 6)
      const bucketStart = monday < startDate ? startDate : monday
      const bucketEnd = sunday > endDate ? endDate : sunday
      const startLabel = includeYear ? bucketStart : bucketStart.slice(5)
      const endLabel = includeYear ? bucketEnd : bucketEnd.slice(5)
      buckets.push({
        label: `${startLabel}-${endLabel}`,
        startDate: bucketStart,
        endDate: bucketEnd,
        amount: 0,
      })
      monday = addDays(monday, 7)
    }
    return buckets
  }

  const includeYear = startDate.slice(0, 4) !== endDate.slice(0, 4)
  return Array.from(
    { length: daysBetween(startDate, endDate) + 1 },
    (_, index) => {
      const date = addDays(startDate, index)
      return {
        label: includeYear ? date : date.slice(5),
        startDate: date,
        endDate: date,
        amount: 0,
      }
    },
  )
}

function aggregateGroups(
  transactions: Transaction[],
  categories: Map<string, Category>,
  sources: Map<string, IncomeSource>,
  total: number,
  by: 'category' | 'source',
  previousTransactions?: Transaction[],
  sortByAmount = true,
): StatisticsGroup[] {
  const groups = new Map<string, { name: string; icon: string; amount: number; count: number; latestDate: string }>()
  // 收入渠道统计：未指定渠道时回退到分类组（如基础收入），避免出现「未指定渠道」
  const sourceKeyOf = (transaction: Transaction) =>
    by === 'category'
      ? transaction.categoryId
      : transaction.incomeSourceId ??
        categories.get(transaction.categoryId)?.incomeGroup ??
        'no-source'
  const previousAmounts = new Map<string, number>()
  for (const transaction of previousTransactions ?? []) {
    const key = sourceKeyOf(transaction)
    previousAmounts.set(
      key,
      addSafe(previousAmounts.get(key) ?? 0, transaction.amount),
    )
  }
  for (const transaction of transactions) {
    const key = sourceKeyOf(transaction)
    let name: string
    let icon: string
    if (by === 'category') {
      const category = categories.get(key)
      if (!category) throw new Error(`账单 ${transaction.id} 关联的分类不存在`)
      name = category.name
      icon = category.icon
    } else if (transaction.incomeSourceId) {
      const source = sources.get(transaction.incomeSourceId)
      if (!source) throw new Error(`账单 ${transaction.id} 关联的收入渠道不存在`)
      name = source.name
      icon = source.icon
    } else {
      const group = categories.get(transaction.categoryId)?.incomeGroup
      if (group) {
        name = INCOME_GROUP_META[group].name
        icon = INCOME_GROUP_META[group].icon
      } else {
        name = '未指定渠道'
        icon = '—'
      }
    }
    const current = groups.get(key) ?? { name, icon, amount: 0, count: 0, latestDate: '' }
    current.amount = addSafe(current.amount, transaction.amount)
    current.count += 1
    if (transaction.transactionDate > current.latestDate) {
      current.latestDate = transaction.transactionDate
    }
    groups.set(key, current)
  }
  const result = [...groups.entries()]
    .map(([id, group]) => ({
      id,
      name: group.name,
      icon: group.icon,
      amount: group.amount,
      count: group.count,
      share: total === 0 ? undefined : (group.amount / total) * 100,
      ...(previousTransactions === undefined
        ? {}
        : {
            hasComparison: true,
            changeRate: changeRate(group.amount, previousAmounts.get(id) ?? 0),
          }),
    }))
  if (sortByAmount) {
    result.sort((left, right) => right.amount - left.amount)
  } else {
    result.sort((left, right) => {
      const leftLatest = groups.get(left.id)?.latestDate ?? ''
      const rightLatest = groups.get(right.id)?.latestDate ?? ''
      return rightLatest.localeCompare(leftLatest) || right.amount - left.amount
    })
  }
  return result
}

export const INCOME_GROUP_META: Readonly<Record<IncomeCategoryGroup, { name: string; icon: string; order: number }>> = {
  basic: { name: '基础收入', icon: '💼', order: 0 },
  wechat: { name: '公众号', icon: '📣', order: 1 },
  zhihu: { name: '知乎平台', icon: '✒️', order: 2 },
  other: { name: '其他收入', icon: '🧩', order: 3 },
}

function aggregateByIncomeGroup(
  transactions: Transaction[],
  categories: Map<string, Category>,
  total: number,
): StatisticsGroup[] {
  const groups = new Map<string, { name: string; icon: string; amount: number; count: number }>()
  for (const transaction of transactions) {
    const category = categories.get(transaction.categoryId)
    if (!category) continue
    const group = category.incomeGroup
    if (!group) continue
    const meta = INCOME_GROUP_META[group]
    const current = groups.get(group) ?? { name: meta.name, icon: meta.icon, amount: 0, count: 0 }
    current.amount = addSafe(current.amount, transaction.amount)
    current.count += 1
    groups.set(group, current)
  }
  return [...groups.entries()]
    .map(([id, group]) => ({
      id,
      name: group.name,
      icon: group.icon,
      amount: group.amount,
      count: group.count,
      share: total === 0 ? undefined : (group.amount / total) * 100,
    }))
    .sort((left, right) => {
      const leftOrder = INCOME_GROUP_META[left.id as IncomeCategoryGroup]?.order ?? 99
      const rightOrder = INCOME_GROUP_META[right.id as IncomeCategoryGroup]?.order ?? 99
      return leftOrder - rightOrder
    })
}

function buildDailyTrend(
  transactions: Transaction[],
  startDate: string,
  endDate: string,
): DayTrendPoint[] {
  const amounts = new Map<string, number>()
  for (const transaction of transactions) {
    amounts.set(
      transaction.transactionDate,
      addSafe(amounts.get(transaction.transactionDate) ?? 0, transaction.amount),
    )
  }
  const count = daysBetween(startDate, endDate) + 1
  return Array.from({ length: count }, (_, index): DayTrendPoint => {
    const date = addDays(startDate, index)
    return { date, amount: amounts.get(date) ?? 0 }
  })
}

function buildWeeklyTrend(
  transactions: Transaction[],
  startDate: string,
  endDate: string,
): WeekTrendPoint[] {
  const points: WeekTrendPoint[] = []
  let monday = startOfIsoWeek(startDate)
  while (monday <= endDate) {
    const sunday = addDays(monday, 6)
    const clippedStart = monday < startDate ? startDate : monday
    const clippedEnd = sunday > endDate ? endDate : sunday
    const thursday = addDays(monday, 3)
    points.push({
      ...getIsoWeek(thursday),
      label: `${monday.slice(5)} 当周`,
      startDate: clippedStart,
      endDate: clippedEnd,
      amount: sum(
        withinPeriod(
          transactions.filter((transaction) => transaction.type === 'expense'),
          clippedStart,
          clippedEnd,
        ),
      ),
    })
    monday = addDays(monday, 7)
  }
  return points
}

function buildTenDayExpenseTrend(
  transactions: Transaction[],
  startDate: string,
  endDate: string,
): ExpenseTrendPoint[] {
  const month = startDate.slice(0, 7)
  const monthEnd = lastDayOfMonth(month)
  const buckets = [
    { firstDay: 1, lastDay: 10 },
    { firstDay: 11, lastDay: 20 },
    { firstDay: 21, lastDay: Number(monthEnd.slice(8, 10)) },
  ]

  return buckets.map(({ firstDay, lastDay }) => {
    const bucketStart = `${month}-${String(firstDay).padStart(2, '0')}`
    const bucketEnd = `${month}-${String(lastDay).padStart(2, '0')}`
    const clippedStart = bucketStart < startDate ? startDate : bucketStart
    const clippedEnd = bucketEnd > endDate ? endDate : bucketEnd
    return {
      label: `${firstDay}-${lastDay}日`,
      startDate: clippedStart,
      endDate: clippedEnd,
      amount:
        clippedStart > clippedEnd
          ? 0
          : sum(withinPeriod(transactions, clippedStart, clippedEnd)),
    }
  })
}

function getIsoWeek(date: string): { weekYear: number; weekNumber: number } {
  const weekYear = Number(date.slice(0, 4))
  const firstMonday = startOfIsoWeek(`${weekYear}-01-04`)
  const firstThursday = addDays(firstMonday, 3)
  const weekNumber = Math.floor(daysBetween(firstThursday, date) / 7) + 1
  return { weekYear, weekNumber }
}

function startOfIsoWeek(date: string): string {
  const day = weekday(date)
  return addDays(date, -(day === 0 ? 6 : day - 1))
}

function weekday(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

// 滚动月份范围按 30 天/月计算，首尾可能跨 13 个自然月；
// 趋势图只保留最近 N 个自然月，保证「12个月」始终显示 12 个点。
function limitMonthRanges<T>(months: T[], range: StatisticsRange): T[] {
  const limit =
    range === '1-month'
      ? 1
      : range === '3-months'
        ? 3
        : range === '6-months'
          ? 6
          : range === '12-months'
            ? 12
            : range === '24-months'
              ? 24
              : months.length
  return months.slice(-limit)
}

function getMonthRanges(
  startDate: string,
  endDate: string,
): Array<{ month: string; startDate: string; endDate: string }> {
  const months: Array<{ month: string; startDate: string; endDate: string }> = []
  let month = startDate.slice(0, 7)
  const endMonth = endDate.slice(0, 7)
  while (month <= endMonth) {
    const first = `${month}-01`
    const last = lastDayOfMonth(month)
    months.push({
      month,
      startDate: first < startDate ? startDate : first,
      endDate: last > endDate ? endDate : last,
    })
    month = addMonths(month, 1)
  }
  return months
}

function aggregateByMonth(
  transactions: Transaction[],
): Map<string, number> {
  const amounts = new Map<string, number>()
  for (const transaction of transactions) {
    const month = transaction.transactionDate.slice(0, 7)
    amounts.set(month, addSafe(amounts.get(month) ?? 0, transaction.amount))
  }
  return amounts
}

function highestMonth(
  amounts: Map<string, number>,
): { month: string; amount: number } | undefined {
  return [...amounts.entries()]
    .sort(
      ([leftMonth, leftAmount], [rightMonth, rightAmount]) =>
        rightAmount - leftAmount || rightMonth.localeCompare(leftMonth),
    )
    .map(([month, amount]) => ({ month, amount }))[0]
}

function yearToDateTransactions(
  transactions: Transaction[],
  sourceId: string,
  today: string,
): Transaction[] {
  return transactions.filter(
    (transaction) =>
      transaction.incomeSourceId === sourceId &&
      transaction.type === 'income' &&
      transaction.transactionDate >= `${today.slice(0, 4)}-01-01` &&
      transaction.transactionDate <= today,
  )
}

function hasIncomeInMonth(
  transactions: Transaction[],
  month: string,
  type: IncomeTargetType,
  refundCategoryIds: Set<string>,
): boolean {
  return transactions.some(
    (transaction) =>
      transaction.transactionDate.startsWith(`${month}-`) &&
      countsTowardIncomeTarget(transaction, type, refundCategoryIds),
  )
}

function makeTargetProgress(
  month: string,
  type: IncomeTargetType,
  transactions: Transaction[],
  target: IncomeTarget | undefined,
  refundCategoryIds: Set<string>,
): IncomeTargetProgress {
  const actualAmount = sum(
    transactions.filter(
      (transaction) =>
        transaction.transactionDate.startsWith(`${month}-`) &&
        countsTowardIncomeTarget(transaction, type, refundCategoryIds),
    ),
  )
  return {
    month,
    type,
    target,
    targetAmount: target?.amount,
    actualAmount,
    completionRate:
      target && target.amount > 0 ? (actualAmount / target.amount) * 100 : undefined,
    isInherited: target !== undefined && target.month !== month,
  }
}

function withinPeriod(
  transactions: Transaction[],
  startDate: string,
  endDate: string,
): Transaction[] {
  return transactions.filter(
    (transaction) =>
      transaction.transactionDate >= startDate &&
      transaction.transactionDate <= endDate,
  )
}

function sum(transactions: Transaction[]): number {
  return transactions.reduce(
    (total, transaction) => addSafe(total, transaction.amount),
    0,
  )
}

function addSafe(total: number, amount: number): number {
  const result = total + amount
  if (!Number.isSafeInteger(result)) {
    throw new Error('统计金额超出安全整数范围')
  }
  return result
}

function ratio(numerator: number, denominator: number): number | undefined {
  return denominator === 0 ? undefined : (numerator / denominator) * 100
}

function changeRate(current: number, previous: number): number | undefined {
  return previous === 0 ? undefined : ((current - previous) / previous) * 100
}

function validateMonth(month: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new RangeError('统计月份必须为 YYYY-MM 格式')
  }
}

function daysInMonth(month: string): number {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
}

export function lastDayOfMonth(month: string): string {
  return `${month}-${String(daysInMonth(month)).padStart(2, '0')}`
}

function addMonths(month: string, amount: number): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, monthNumber - 1 + amount, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

function addDays(date: string, amount: number): string {
  const [year, month, day] = date.split('-').map(Number)
  const result = new Date(Date.UTC(year, month - 1, day + amount))
  return [
    String(result.getUTCFullYear()).padStart(4, '0'),
    String(result.getUTCMonth() + 1).padStart(2, '0'),
    String(result.getUTCDate()).padStart(2, '0'),
  ].join('-')
}

function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

function daysBetween(startDate: string, endDate: string): number {
  const toUtc = (date: string) => {
    const [year, month, day] = date.split('-').map(Number)
    return Date.UTC(year, month - 1, day)
  }
  return Math.round((toUtc(endDate) - toUtc(startDate)) / 86_400_000)
}
