import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Transaction } from '../../database/types'
import { PocketLedgerDatabase } from '../../database/db'
import { initializeDatabase } from '../../database/initialize'
import { CategoryRepository } from '../../repositories/categoryRepository'
import { IncomeSourceRepository } from '../../repositories/incomeSourceRepository'
import { IncomeTargetRepository } from '../../repositories/incomeTargetRepository'
import { TransactionRepository } from '../../repositories/transactionRepository'
import {
  getIncomeTargetHistory,
  getIncomeTargetProgress,
  getCategoryStatistics,
  getOverviewStatistics,
  getSideIncomeStatistics,
  resolveStatisticsPeriod,
  setIncomeTarget,
  type StatisticsRepositories,
} from '../statisticsService'

describe('statisticsService', () => {
  let db: PocketLedgerDatabase
  let transactions: TransactionRepository
  let targets: IncomeTargetRepository
  let repositories: StatisticsRepositories

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`statistics-${crypto.randomUUID()}`)
    await db.open()
    await initializeDatabase(db)
    transactions = new TransactionRepository(db)
    targets = new IncomeTargetRepository(db)
    repositories = {
      transactions,
      categories: new CategoryRepository(db),
      incomeSources: new IncomeSourceRepository(db),
      incomeTargets: targets,
    }
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('resolves calendar and rolling statistics periods', () => {
    const now = new Date(2026, 0, 15, 12)

    expect(resolveStatisticsPeriod('day', undefined, now)).toMatchObject({
      startDate: '2026-01-15',
      endDate: '2026-01-15',
      comparisonStartDate: '2026-01-14',
      comparisonEndDate: '2026-01-14',
      days: 1,
    })
    expect(resolveStatisticsPeriod('week', undefined, now)).toMatchObject({
      startDate: '2026-01-12',
      endDate: '2026-01-18',
      comparisonStartDate: '2026-01-05',
      comparisonEndDate: '2026-01-11',
      days: 7,
    })
    expect(resolveStatisticsPeriod('month', undefined, now)).toMatchObject({
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      comparisonStartDate: '2025-12-01',
      comparisonEndDate: '2025-12-31',
      days: 31,
    })
    expect(resolveStatisticsPeriod('year', undefined, now)).toMatchObject({
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      comparisonStartDate: '2025-01-01',
      comparisonEndDate: '2025-12-31',
      days: 365,
    })
    expect(
      resolveStatisticsPeriod(
        'custom',
        { startDate: '2025-12-30', endDate: '2026-01-02' },
        now,
      ),
    ).toMatchObject({
      startDate: '2025-12-30',
      endDate: '2026-01-02',
      comparisonStartDate: '2025-12-26',
      comparisonEndDate: '2025-12-29',
      days: 4,
    })
    // 滚动月份用于洞察/渠道表现：固定 30 天/月，结束于今天
    for (const [range, days] of [
      ['1-month', 30],
      ['3-months', 90],
      ['6-months', 180],
      ['12-months', 360],
      ['24-months', 720],
    ] as const) {
      const period = resolveStatisticsPeriod(range, undefined, now)
      expect(period.endDate).toBe('2026-01-15')
      expect(period.days).toBe(days)
      expect(period.comparisonDays).toBe(days)
    }
    expect(() =>
      resolveStatisticsPeriod(
        'custom',
        { startDate: '2026-02-30', endDate: '2026-03-01' },
        now,
      ),
    ).toThrow('自定义统计范围')
  })

  it('aggregates income, expense, ratios and natural-day averages excluding deleted bills', async () => {
    await addTransaction({
      id: 'salary-jan',
      type: 'income',
      amount: 100000,
      categoryId: 'income-salary',
      transactionDate: '2026-01-12',
    })
    await addTransaction({
      id: 'wechat-jan',
      type: 'income',
      amount: 10000,
      categoryId: 'wechat-traffic',
      incomeSourceId: 'wechat',
      transactionDate: '2026-01-13',
    })
    await addTransaction({
      id: 'expense-jan',
      amount: 5000,
      transactionDate: '2026-01-14',
    })
    await addTransaction({
      id: 'deleted-expense',
      amount: 99000,
      transactionDate: '2026-01-15',
    })
    await db.transactions.update('deleted-expense', {
      deletedAt: new Date().toISOString(),
    })
    await addTransaction({
      id: 'salary-dec',
      type: 'income',
      amount: 90000,
      categoryId: 'income-salary',
      transactionDate: '2025-12-12',
    })
    await addTransaction({
      id: 'expense-dec',
      amount: 10000,
      transactionDate: '2025-12-14',
    })

    const overview = await getOverviewStatistics(
      'month',
      undefined,
      repositories,
      new Date(2026, 0, 15, 12),
    )

    expect(overview).toMatchObject({
      income: 110000,
      expense: 5000,
      balance: 105000,
      expenseIncomeRatio: (5000 / 110000) * 100,
      incomeChangeRate: ((110000 - 90000) / 90000) * 100,
      expenseChangeRate: -50,
      averageDailyExpense: 5000 / 31,
      expenseCount: 1,
      yearToDateIncome: 110000,
    })
    expect(overview.expenseCategories[0]).toMatchObject({
      id: 'expense-food',
      amount: 5000,
      count: 1,
      share: 100,
    })
    expect(overview.highestExpense?.id).toBe('expense-jan')
    expect(overview.incomeSources.map(({ id }) => id)).toEqual([
      'basic',
      'wechat',
    ])
    expect(overview.dailyExpenseTrend).toHaveLength(31)
    expect(overview.dailyExpenseTrend.find(({ date }) => date === '2026-01-14'))
      .toEqual({ date: '2026-01-14', amount: 5000 })
  })

  it('calculates a category share, previous-period change, and daily trend', async () => {
    await addTransaction({
      id: 'food-previous-week',
      amount: 1000,
      transactionDate: '2026-01-05',
    })
    await addTransaction({
      id: 'food-monday',
      amount: 2000,
      transactionDate: '2026-01-12',
    })
    await addTransaction({
      id: 'food-tuesday',
      amount: 3000,
      transactionDate: '2026-01-13',
    })
    await addTransaction({
      id: 'transport-current-week',
      amount: 5000,
      categoryId: 'expense-transport',
      transactionDate: '2026-01-14',
    })
    await addTransaction({
      id: 'deleted-food',
      amount: 9000,
      transactionDate: '2026-01-14',
    })
    await db.transactions.update('deleted-food', {
      deletedAt: new Date().toISOString(),
    })

    const category = await getCategoryStatistics(
      'expense-food',
      'week',
      undefined,
      repositories,
      new Date(2026, 0, 15, 12),
    )

    expect(category).toMatchObject({
      total: 5000,
      count: 2,
      share: 50,
      averageAmount: 2500,
      previousTotal: 1000,
      changeRate: 400,
      trendGranularity: 'day',
    })
    expect(category?.dailyAverage).toBe(5000 / 7)
    expect(category?.trend).toHaveLength(7)
    expect(category?.trend.slice(0, 2)).toMatchObject([
      { label: '01-12', amount: 2000 },
      { label: '01-13', amount: 3000 },
    ])
  })

  it('uses monthly buckets for yearly views and weekly buckets for longer custom ranges', async () => {
    const year = await getCategoryStatistics(
      'expense-food',
      'year',
      undefined,
      repositories,
      new Date(2026, 11, 15, 12),
    )
    const custom = await getCategoryStatistics(
      'expense-food',
      'custom',
      { startDate: '2026-10-01', endDate: '2026-11-09' },
      repositories,
      new Date(2026, 11, 15, 12),
    )

    expect(year?.trendGranularity).toBe('month')
    expect(year?.trend).toHaveLength(12)
    expect(custom?.trendGranularity).toBe('week')
    expect(custom?.trend[0]).toMatchObject({
      startDate: '2026-10-01',
      endDate: '2026-10-04',
    })
  })

  it('returns undefined comparisons for zero denominators and assigns ISO week across years', async () => {
    await addTransaction({
      id: 'first-week-expense',
      amount: 3500,
      transactionDate: '2026-01-01',
    })

    const overview = await getOverviewStatistics(
      'month',
      undefined,
      repositories,
      new Date(2026, 0, 15, 12),
    )

    expect(overview.expenseIncomeRatio).toBeUndefined()
    expect(overview.incomeChangeRate).toBeUndefined()
    expect(overview.weeklyExpenseTrend[0]).toMatchObject({
      weekYear: 2026,
      weekNumber: 1,
      label: '12-29 当周',
      startDate: '2026-01-01',
      endDate: '2026-01-04',
      amount: 3500,
    })
  })

  it('uses the Thursday rule to assign a January week to the prior ISO year', async () => {
    await addTransaction({
      id: 'iso-year-edge',
      amount: 2700,
      transactionDate: '2021-01-01',
    })

    const overview = await getOverviewStatistics(
      'month',
      undefined,
      repositories,
      new Date(2021, 0, 15, 12),
    )

    expect(overview.weeklyExpenseTrend[0]).toMatchObject({
      weekYear: 2020,
      weekNumber: 53,
      label: '12-28 当周',
      amount: 2700,
    })
  })

  it('builds ten-day monthly buckets and all twelve yearly expense buckets', async () => {
    await addTransaction({
      id: 'expense-first-ten-day',
      amount: 1000,
      transactionDate: '2026-02-10',
    })
    await addTransaction({
      id: 'expense-second-ten-day',
      amount: 2500,
      transactionDate: '2026-02-11',
    })
    await addTransaction({
      id: 'expense-last-ten-day',
      amount: 4500,
      transactionDate: '2026-02-28',
    })

    const monthly = await getOverviewStatistics(
      'month',
      undefined,
      repositories,
      new Date(2026, 1, 12, 12),
    )
    const yearly = await getOverviewStatistics(
      '12-months',
      undefined,
      repositories,
      new Date(2026, 1, 12, 12),
    )

    expect(monthly.tenDayExpenseTrend).toEqual([
      {
        label: '1-10日',
        startDate: '2026-02-01',
        endDate: '2026-02-10',
        amount: 1000,
      },
      {
        label: '11-20日',
        startDate: '2026-02-11',
        endDate: '2026-02-20',
        amount: 2500,
      },
      {
        label: '21-28日',
        startDate: '2026-02-21',
        endDate: '2026-02-28',
        amount: 4500,
      },
    ])
    expect(yearly.yearlyExpenseTrend).toHaveLength(12)
    expect(yearly.yearlyExpenseTrend[0]).toMatchObject({
      label: '1月',
      amount: 0,
    })
    expect(yearly.yearlyExpenseTrend[1]).toMatchObject({
      label: '2月',
      amount: 8000,
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    })
    expect(yearly.yearlyExpenseTrend[11]).toMatchObject({
      label: '12月',
      amount: 0,
    })
  })

  it('counts only wechat and zhihu income as side income while totals include every income category', async () => {
    await addTransaction({
      id: 'salary',
      type: 'income',
      amount: 100000,
      categoryId: 'income-salary',
      transactionDate: '2026-01-02',
    })
    await addTransaction({
      id: 'wechat',
      type: 'income',
      amount: 12000,
      categoryId: 'wechat-traffic',
      incomeSourceId: 'wechat',
      transactionDate: '2026-01-03',
    })
    await addTransaction({
      id: 'refund',
      type: 'income',
      amount: 500,
      categoryId: 'income-refund',
      transactionDate: '2026-01-04',
    })
    await addTransaction({
      id: 'zhihu',
      type: 'income',
      amount: 8000,
      categoryId: 'zhihu-zizhi',
      incomeSourceId: 'zhihu',
      transactionDate: '2025-12-03',
    })

    const side = await getSideIncomeStatistics(
      'month',
      undefined,
      repositories,
      new Date(2026, 0, 15, 12),
    )

    expect(side).toMatchObject({
      currentMonth: 12000,
      previousMonth: 8000,
      yearToDate: 12000,
      allTime: 20000,
      periodAmount: 12000,
      periodTotalIncome: 112500,
      yearToDateTotalIncome: 112500,
      allTimeTotalIncome: 120500,
      shareOfTotalIncome: (12000 / 112500) * 100,
      monthChangeRate: 50,
      periodChangeRate: 50,
    })
    expect(side.sources.find(({ source }) => source.id === 'wechat')).toMatchObject({
      currentMonth: 12000,
      allTime: 12000,
      periodAmount: 12000,
      categories: [{ id: 'wechat-traffic', amount: 12000, share: 100 }],
    })
    expect(side.incomeCategories).toMatchObject([
      { id: 'income-refund', amount: 500, count: 1 },
      { id: 'wechat-traffic', amount: 12000, count: 1 },
      { id: 'income-salary', amount: 100000, count: 1 },
    ])
    const salaryStatistics = await getCategoryStatistics(
      'income-salary',
      'month',
      undefined,
      repositories,
      new Date(2026, 0, 15, 12),
    )
    expect(salaryStatistics).toMatchObject({
      total: 100000,
      count: 1,
      share: (100000 / 112500) * 100,
      category: { type: 'income', sourceId: null },
    })
    const channelCategory = await getCategoryStatistics(
      'wechat-traffic',
      'month',
      undefined,
      repositories,
      new Date(2026, 0, 15, 12),
    )
    expect(channelCategory?.sourceName).toBe('公众号')

    const dailySide = await getSideIncomeStatistics(
      'day',
      undefined,
      repositories,
      new Date(2026, 0, 3, 12),
    )
    expect(dailySide.periodAmount).toBe(12000)
  })

  it('inherits monthly targets, reports completion above 100%, and removes month overrides', async () => {
    await addTransaction({
      id: 'side-income',
      type: 'income',
      amount: 12000,
      categoryId: 'wechat-traffic',
      incomeSourceId: 'wechat',
      transactionDate: '2026-01-03',
    })
    await addTransaction({
      id: 'ordinary-income',
      type: 'income',
      amount: 50000,
      categoryId: 'income-salary',
      transactionDate: '2026-01-04',
    })
    await addTransaction({
      id: 'refund-income',
      type: 'income',
      amount: 3000,
      categoryId: 'income-refund',
      transactionDate: '2026-01-05',
    })
    await setIncomeTarget('2025-12', 'side', 10000, targets)

    const progress = await getIncomeTargetProgress('2026-01', 'side', repositories)
    expect(progress).toMatchObject({
      targetAmount: 10000,
      actualAmount: 12000,
      completionRate: 120,
      isInherited: true,
    })

    await setIncomeTarget('2026-01', 'side', 0, targets)
    expect(
      await targets.getForMonth('2026-01', 'side'),
    ).toMatchObject({ month: '2025-12', amount: 10000 })

    // 退款计入收入，但不计入「全部收入」月目标完成进度
    const refundStatistics = await getCategoryStatistics(
      'income-refund',
      'month',
      undefined,
      repositories,
      new Date(2026, 0, 15, 12),
    )
    expect(refundStatistics).toBeDefined()
    expect(refundStatistics?.total).toBe(3000)

    const totalProgress = await getIncomeTargetProgress(
      '2026-01',
      'total',
      repositories,
    )
    expect(totalProgress.actualAmount).toBe(62000)
    expect(totalProgress.completionRate).toBeUndefined()
    const history = await getIncomeTargetHistory(
      'side',
      repositories,
      new Date(2026, 0, 15, 12),
    )
    expect(history[0]).toMatchObject({
      month: '2026-01',
      actualAmount: 12000,
      targetAmount: 10000,
      isInherited: true,
    })
    expect(history.some(({ month }) => month === '2025-12')).toBe(true)
  })

  it('calculates overview and side-income charts within the 1000-bill query budget', async () => {
    const timestamp = new Date().toISOString()
    await db.transactions.bulkAdd(
      Array.from({ length: 1000 }, (_, index): Transaction => {
        const month = String((index % 12) + 1).padStart(2, '0')
        const day = String((index % 28) + 1).padStart(2, '0')
        const isSideIncome = index % 4 === 0
        const isIncome = isSideIncome || index % 2 === 0
        return {
          id: `perf-${index}`,
          type: isIncome ? 'income' : 'expense',
          amount: 1000 + index,
          categoryId: isSideIncome
            ? 'wechat-traffic'
            : isIncome
              ? 'income-salary'
              : 'expense-food',
          incomeSourceId: isSideIncome ? 'wechat' : null,
          note: '',
          transactionDate: `2026-${month}-${day}`,
          createdAt: timestamp,
          updatedAt: timestamp,
        }
      }),
    )

    const queryStart = performance.now()
    const overview = await getOverviewStatistics(
      '12-months',
      undefined,
      repositories,
      new Date(2026, 11, 15, 12),
    )
    const overviewDuration = performance.now() - queryStart
    const sideStart = performance.now()
    const side = await getSideIncomeStatistics(
      '12-months',
      undefined,
      repositories,
      new Date(2026, 11, 15, 12),
    )
    const sideDuration = performance.now() - sideStart

    expect(overview.monthlyTrend).toHaveLength(12)
    expect(overview.expenseCount).toBeGreaterThan(0)
    expect(side.monthlyTrend).toHaveLength(12)
    expect(side.allTime).toBeGreaterThan(0)
    expect(overviewDuration).toBeLessThan(800)
    expect(sideDuration).toBeLessThan(800)
  })

  async function addTransaction(
    overrides: Partial<Transaction> & Pick<Transaction, 'id'>,
  ): Promise<void> {
    const timestamp = new Date().toISOString()
    const { id, ...fields } = overrides
    const transaction: Transaction = {
      id,
      type: 'expense',
      amount: 2500,
      categoryId: 'expense-food',
      incomeSourceId: null,
      note: '',
      transactionDate: '2026-01-01',
      createdAt: timestamp,
      updatedAt: timestamp,
      ...fields,
    }
    await transactions.add(transaction)
  }
})
