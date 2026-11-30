import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Transaction } from '../../database/types'
import { PocketLedgerDatabase } from '../../database/db'
import { initializeDatabase } from '../../database/initialize'
import { BackupRepository } from '../../repositories/backupRepository'
import { CategoryRepository } from '../../repositories/categoryRepository'
import { IncomeSourceRepository } from '../../repositories/incomeSourceRepository'
import { SettingsRepository } from '../../repositories/settingsRepository'
import { TransactionRepository } from '../../repositories/transactionRepository'
import {
  getConsumptionInsights,
  getExpenseCategoryTrend,
  getInsightThresholds,
  saveInsightThresholds,
  type InsightRepositories,
} from '../insightService'

describe('insightService', () => {
  let db: PocketLedgerDatabase
  let transactions: TransactionRepository
  let repositories: InsightRepositories

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`insights-${crypto.randomUUID()}`)
    await db.open()
    await initializeDatabase(db)
    transactions = new TransactionRepository(db)
    repositories = {
      transactions,
      categories: new CategoryRepository(db),
      incomeSources: new IncomeSourceRepository(db),
      settings: new SettingsRepository(db),
    }
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('requires active bills across at least two months and invalidates after a new bill', async () => {
    await addBill({ id: 'one-month', transactionDate: '2026-02-01' })
    const first = await getConsumptionInsights(repositories, testNow())
    expect(first).toMatchObject({ insufficientData: true, dataMonthsFound: 1 })

    await addBill({ id: 'previous-month', transactionDate: '2026-01-20' })
    const second = await getConsumptionInsights(repositories, testNow())
    expect(second).toMatchObject({ insufficientData: false, dataMonthsFound: 2 })

    await transactions.softDelete('previous-month')
    const third = await getConsumptionInsights(repositories, testNow())
    expect(third).toMatchObject({ insufficientData: true, dataMonthsFound: 1 })
  })

  it('applies configurable R1–R3 thresholds and creates scoped bill targets', async () => {
    await addBill({
      id: 'expense-previous',
      amount: 10_000,
      transactionDate: '2026-01-10',
    })
    await addBill({ id: 'expense-current', amount: 12_000 })

    const initial = await getConsumptionInsights(repositories, testNow())
    expect(initial.items.map(({ ruleId }) => ruleId)).toEqual(['R1', 'R2'])
    expect(initial.items[0]).toMatchObject({
      text: '本月支出较上月增加20.0%，建议关注消费变化。',
      target: {
        path: '/insights',
        query: { range: 'current-month', focus: 'expense' },
      },
    })
    expect(initial.items[1].target.query).toMatchObject({
      type: 'expense',
      categoryId: 'expense-food',
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    })

    await saveInsightThresholds(
      {
        expenseChangePercent: 25,
        categorySharePercent: 100,
        categoryGrowthPercent: 15,
      },
      repositories.settings,
    )
    expect(await getInsightThresholds(repositories.settings)).toEqual({
      expenseChangePercent: 25,
      categorySharePercent: 100,
      categoryGrowthPercent: 15,
    })
    const configured = await getConsumptionInsights(repositories, testNow())
    expect(configured.items.map(({ ruleId }) => ruleId)).toEqual(['R2', 'R3'])
    expect(configured.items[1].text).toContain('增加20.0%')
    expect(configured.items[1].target.query.categoryId).toBe('expense-food')
  })

  it('handles a zero previous expense period and a zero current expense period', async () => {
    await addBill({
      id: 'previous-expense',
      amount: 10_000,
      transactionDate: '2026-01-10',
    })
    await addBill({
      id: 'current-month-income',
      type: 'income',
      categoryId: 'income-salary',
    })
    const decrease = await getConsumptionInsights(repositories, testNow())
    expect(decrease.items.find(({ ruleId }) => ruleId === 'R1')?.text).toContain(
      '减少100.0%',
    )

    await db.transactions.clear()
    await addBill({
      id: 'previous-month-income',
      type: 'income',
      categoryId: 'income-salary',
      transactionDate: '2026-01-10',
    })
    await addBill({ id: 'first-current-expense', amount: 10_000 })
    const noBaseline = await getConsumptionInsights(repositories, testNow())
    expect(noBaseline.items.some(({ ruleId }) => ruleId === 'R1')).toBe(false)
  })

  it('does not compare income against a zero prior month and adds the largest positive source', async () => {
    await addBill({
      id: 'income-prev',
      type: 'income',
      amount: 10_000,
      categoryId: 'income-salary',
      transactionDate: '2026-01-05',
    })
    await addBill({
      id: 'income-current-salary',
      type: 'income',
      amount: 10_000,
      categoryId: 'income-salary',
    })
    await addBill({
      id: 'income-current-wechat',
      type: 'income',
      amount: 1_000,
      categoryId: 'wechat-traffic',
      incomeSourceId: 'wechat',
      transactionDate: '2026-02-12',
    })

    const analysis = await getConsumptionInsights(repositories, testNow())
    const incomeRules = analysis.items.filter(
      ({ ruleId }) => ruleId === 'R4' || ruleId === 'R5',
    )
    expect(incomeRules.map(({ ruleId }) => ruleId)).toEqual(['R4', 'R5'])
    expect(incomeRules[1]).toMatchObject({
      text: '收入增长主要来自微信公众号。',
      target: {
        path: '/bills',
        query: { type: 'income', sourceId: 'wechat' },
      },
    })

    await db.transactions.clear()
    await addBill({
      id: 'income-zero-prior',
      type: 'income',
      amount: 1_000,
      categoryId: 'income-salary',
    })
    await addBill({
      id: 'has-previous-month',
      amount: 100,
      transactionDate: '2026-01-10',
    })
    const zeroBase = await getConsumptionInsights(repositories, testNow())
    expect(zeroBase.items.some(({ ruleId }) => ruleId === 'R4')).toBe(false)
  })

  it('reports side-channel changes and contribution only for positive channel income', async () => {
    await addBill({
      id: 'zhihu-prev',
      type: 'income',
      amount: 10_000,
      categoryId: 'zhihu-zizhi',
      incomeSourceId: 'zhihu',
      transactionDate: '2026-01-10',
    })
    await addBill({
      id: 'zhihu-current',
      type: 'income',
      amount: 15_000,
      categoryId: 'zhihu-zizhi',
      incomeSourceId: 'zhihu',
    })
    await addBill({
      id: 'no-source-current',
      type: 'income',
      amount: 2_000,
      categoryId: 'income-salary',
    })

    const analysis = await getConsumptionInsights(repositories, testNow())
    const channelRules = analysis.items.filter(
      ({ ruleId }) => ruleId === 'R6' || ruleId === 'R7',
    )
    expect(channelRules.map(({ ruleId }) => ruleId)).toEqual(['R6', 'R7'])
    expect(channelRules[0].text).toContain('本月知乎收入为150.00元，较上月增加50.00元')
    expect(channelRules[1]).toMatchObject({
      text: '知乎占副业收入的100.0%，是当前副业收入的主要来源。',
      target: { path: '/insights/side-income' },
    })
  })

  it('detects three rising months, recurring amounts and provides a category trend destination', async () => {
    const foodAmounts = [10_000, 11_000, 12_000, 13_000]
    for (const [index, amount] of foodAmounts.entries()) {
      await addBill({
        id: `food-month-${index}`,
        amount,
        transactionDate: `${['2025-11', '2025-12', '2026-01', '2026-02'][index]}-10`,
      })
    }
    for (const [index, amount] of [100_000, 105_000, 101_000].entries()) {
      await addBill({
        id: `housing-month-${index}`,
        amount,
        categoryId: 'expense-housing',
        transactionDate: `${['2025-12', '2026-01', '2026-02'][index]}-10`,
      })
    }

    const analysis = await getConsumptionInsights(repositories, testNow())
    const growth = analysis.items.find(({ ruleId, id }) =>
      ruleId === 'R8' && id === 'R8-expense-food',
    )
    expect(growth).toMatchObject({
      text: '餐饮支出已连续3个月增长，累计增加30.00元。',
      target: {
        path: '/insights',
        query: {
          range: '3-months',
          focus: 'category-trend',
          categoryId: 'expense-food',
        },
      },
    })
    const recurring = analysis.items.find(
      ({ ruleId }) => ruleId === 'R10',
    )
    expect(recurring?.text).toContain('住房可能是固定支出')

    const trend = await getExpenseCategoryTrend(
      'expense-housing',
      repositories,
      testNow(),
    )
    expect(trend?.points).toEqual([
      { month: '2025-11', amount: 0 },
      { month: '2025-12', amount: 100_000 },
      { month: '2026-01', amount: 105_000 },
      { month: '2026-02', amount: 101_000 },
    ])
  })

  it('flags a large bill using the calendar-day average and targets the individual bill', async () => {
    await addBill({
      id: 'last-month',
      amount: 1_000,
      transactionDate: '2026-01-15',
    })
    for (let index = 0; index < 27; index += 1) {
      await addBill({ id: `small-${index}`, amount: 1_000 })
    }
    await addBill({ id: 'large-bill', amount: 100_000 })

    const analysis = await getConsumptionInsights(repositories, testNow())
    const largeBill = analysis.items.find(
      ({ ruleId }) => ruleId === 'R9',
    )
    expect(largeBill).toMatchObject({
      text: '本月出现一笔1,000.00元的大额支出，高于日常水平。',
      target: {
        path: '/bills',
        query: { transactionId: 'large-bill' },
      },
    })
  })

  it('sorts by rule priority, caps output at eight, and rejects damaged settings', async () => {
    const categories = [
      'expense-food',
      'expense-transport',
      'expense-shopping',
      'expense-housing',
      'expense-utilities',
      'expense-communication',
      'expense-medical',
      'expense-entertainment',
      'expense-learning',
      'expense-travel',
    ]
    for (const categoryId of categories) {
      await addBill({
        id: `prev-${categoryId}`,
        amount: 1_000,
        categoryId,
        transactionDate: '2026-01-10',
      })
      await addBill({
        id: `current-${categoryId}`,
        amount: 2_000,
        categoryId,
      })
    }
    const analysis = await getConsumptionInsights(repositories, testNow())
    expect(analysis.items).toHaveLength(8)
    expect(analysis.items.map(({ ruleId }) => ruleId)).toEqual([
      'R1',
      'R3',
      'R3',
      'R3',
      'R3',
      'R3',
      'R3',
      'R3',
    ])

    await repositories.settings.set('insightThresholds', { expenseChangePercent: -1 })
    await expect(getInsightThresholds(repositories.settings)).rejects.toThrow(
      '消费洞察阈值 expenseChangePercent 必须在 0 到 1000 之间',
    )
  })

  it('invalidates cached copy when category/channel names or restored bills change', async () => {
    await addBill({
      id: 'food-prev',
      amount: 10_000,
      transactionDate: '2026-01-10',
    })
    await addBill({ id: 'food-current', amount: 12_000 })
    await addBill({
      id: 'zhihu-prev',
      type: 'income',
      amount: 10_000,
      categoryId: 'zhihu-zizhi',
      incomeSourceId: 'zhihu',
      transactionDate: '2026-01-10',
    })
    await addBill({
      id: 'zhihu-current',
      type: 'income',
      amount: 15_000,
      categoryId: 'zhihu-zizhi',
      incomeSourceId: 'zhihu',
    })

    const initial = await getConsumptionInsights(repositories, testNow())
    expect(initial.items.some(({ text }) => text.includes('餐饮'))).toBe(true)
    expect(initial.items.some(({ text }) => text.includes('知乎'))).toBe(true)

    const category = await repositories.categories.getById('expense-food')
    const source = await repositories.incomeSources.getById('zhihu')
    if (!category || !source) throw new Error('默认分类或收入渠道缺失')
    await repositories.categories.save({ ...category, name: '食物' })
    await repositories.incomeSources.save({ ...source, name: '知识平台' })
    const renamed = await getConsumptionInsights(repositories, testNow())
    expect(renamed.items.some(({ text }) => text.includes('食物'))).toBe(true)
    expect(renamed.items.some(({ text }) => text.includes('知识平台'))).toBe(true)

    const backup = new BackupRepository(db)
    const snapshot = await backup.getSnapshot()
    snapshot.transactions = snapshot.transactions.filter(
      ({ transactionDate }) => transactionDate.startsWith('2026-02'),
    )
    await backup.replaceAll(snapshot)
    const restored = await getConsumptionInsights(repositories, testNow())
    expect(restored).toMatchObject({
      insufficientData: true,
      dataMonthsFound: 1,
      items: [],
    })
  })

  async function addBill(
    overrides: Partial<Transaction> & Pick<Transaction, 'id'>,
  ): Promise<void> {
    const timestamp = new Date().toISOString()
    const { id, ...fields } = overrides
    await transactions.add({
      id,
      type: 'expense',
      amount: 2_500,
      categoryId: 'expense-food',
      incomeSourceId: null,
      note: '',
      transactionDate: '2026-02-10',
      createdAt: timestamp,
      updatedAt: timestamp,
      ...fields,
    })
  }

  function testNow(): Date {
    return new Date(2026, 1, 15, 12)
  }
})
