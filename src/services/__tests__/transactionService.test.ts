import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PocketLedgerDatabase } from '../../database/db'
import { initializeDatabase } from '../../database/initialize'
import { CategoryRepository } from '../../repositories/categoryRepository'
import { IncomeSourceRepository } from '../../repositories/incomeSourceRepository'
import { TransactionRepository } from '../../repositories/transactionRepository'
import type { Transaction } from '../../database/types'
import {
  createTransaction,
  getCurrentLocalDate,
  getCurrentLocalMonth,
  getCurrentLocalTime,
  getHomeDashboard,
  parseAmountToCents,
} from '../transactionService'

describe('transactionService', () => {
  let db: PocketLedgerDatabase
  let transactions: TransactionRepository

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`transaction-service-${crypto.randomUUID()}`)
    await db.open()
    await initializeDatabase(db)
    transactions = new TransactionRepository(db)
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('parses positive amounts into integer cents and rejects invalid values', () => {
    expect(parseAmountToCents('12')).toBe(1200)
    expect(parseAmountToCents('12.3')).toBe(1230)
    expect(parseAmountToCents('.05')).toBe(5)
    expect(parseAmountToCents('0')).toBeUndefined()
    expect(parseAmountToCents('-1')).toBeUndefined()
    expect(parseAmountToCents('1.001')).toBeUndefined()
    expect(parseAmountToCents('90071992547409.92')).toBeUndefined()
  })

  it('formats the supplied local date and time without converting through UTC', () => {
    const date = new Date(2026, 0, 2, 3, 4)
    expect(getCurrentLocalDate(date)).toBe('2026-01-02')
    expect(getCurrentLocalTime(date)).toBe('03:04')
    expect(getCurrentLocalMonth(date)).toBe('2026-01')
  })

  it('aggregates the requested transaction month and excludes soft-deleted items', async () => {
    const timestamp = new Date().toISOString()
    await transactions.add(
      makeTransaction({
        id: 'income-current',
        type: 'income',
        amount: 12000,
        categoryId: 'income-salary',
        transactionDate: '2026-11-12',
      }),
    )
    await transactions.add(
      makeTransaction({
        id: 'expense-current',
        amount: 2500,
        transactionDate: '2026-11-13',
      }),
    )
    await transactions.add(
      makeTransaction({
        id: 'expense-old',
        amount: 9900,
        transactionDate: '2026-10-31',
      }),
    )
    await transactions.add(
      makeTransaction({
        id: 'expense-deleted',
        amount: 7000,
        transactionDate: '2026-11-14',
      }),
    )
    await db.transactions.update('expense-deleted', {
      deletedAt: timestamp,
      updatedAt: timestamp,
    })

    const dashboard = await getHomeDashboard('2026-11', {
      transactions,
      categories: new CategoryRepository(db),
      incomeSources: new IncomeSourceRepository(db),
    })

    expect(dashboard).toMatchObject({
      month: '2026-11',
      incomeAmount: 12000,
      expenseAmount: 2500,
      balance: 9500,
    })
    expect(dashboard.recentTransactions.map(({ transaction }) => transaction.id))
      .not.toContain('expense-deleted')
  })

  it('saves the transaction and recent category/source settings atomically', async () => {
    await createTransaction(
      {
        type: 'income',
        amount: 4500,
        categoryId: 'zhihu-zizhi',
        incomeSourceId: 'zhihu',
        transactionDate: '2026-11-30',
        transactionTime: '15:20',
        note: '',
      },
      transactions,
    )

    expect(await db.transactions.count()).toBe(1)
    expect(await db.settings.get('recentCategory.income')).toMatchObject({
      value: 'zhihu-zizhi',
    })
    expect(await db.settings.get('recentIncomeSource')).toMatchObject({
      value: 'zhihu',
    })
  })
})

function makeTransaction(overrides: Partial<Transaction>): Transaction {
  const timestamp = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    type: 'expense',
    amount: 2500,
    categoryId: 'expense-food',
    incomeSourceId: null,
    note: '',
    transactionDate: '2026-11-30',
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  }
}
