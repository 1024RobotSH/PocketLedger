import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PocketLedgerDatabase } from '../../database/db'
import { initializeDatabase } from '../../database/initialize'
import {
  TransactionRepository,
  TransactionValidationError,
} from '../transactionRepository'
import { IncomeTargetRepository } from '../incomeTargetRepository'
import type { Transaction } from '../../database/types'

describe('TransactionRepository', () => {
  let db: PocketLedgerDatabase
  let repository: TransactionRepository

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`transactions-${crypto.randomUUID()}`)
    await db.open()
    await initializeDatabase(db)
    repository = new TransactionRepository(db)
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('enforces amount, type, and income-source/category relationships', async () => {
    await expect(
      repository.add(createTransaction({ amount: 0 })),
    ).rejects.toBeInstanceOf(TransactionValidationError)

    await expect(
      repository.add(
        createTransaction({
          type: 'income',
          categoryId: 'zhihu-zizhi',
          incomeSourceId: 'wechat',
        }),
      ),
    ).rejects.toThrow('收入渠道与渠道专属分类不匹配')

    await expect(
      repository.add(
        createTransaction({
          type: 'expense',
          categoryId: 'expense-food',
          incomeSourceId: 'wechat',
        }),
      ),
    ).rejects.toThrow('支出账单不能指定收入渠道')

    await repository.add(
      createTransaction({
        type: 'income',
        categoryId: 'zhihu-zizhi',
        incomeSourceId: 'zhihu',
      }),
    )
    expect(await repository.listActive()).toHaveLength(1)
  })

  it('excludes soft-deleted transactions by default and restores them explicitly', async () => {
    const transaction = createTransaction()
    await repository.add(transaction)
    await repository.softDelete(transaction.id)

    expect(await repository.getById(transaction.id)).toBeUndefined()
    expect(await repository.listActive()).toHaveLength(0)
    expect(await repository.listDeleted()).toHaveLength(1)
    expect(
      (await repository.getIncludingDeleted(transaction.id))?.deletedAt,
    ).toBeTruthy()

    await repository.restore(transaction.id)
    expect(await repository.listActive()).toHaveLength(1)
  })

  it('does not permanently delete an active transaction', async () => {
    const transaction = createTransaction()
    await repository.add(transaction)

    await expect(
      repository.permanentlyDelete(transaction.id),
    ).rejects.toThrow('只能彻底删除回收站中的账单')
    expect(await repository.getById(transaction.id)).toBeDefined()
  })

  it('uses the latest target at or before a month without mixing target types', async () => {
    const targets = new IncomeTargetRepository(db)
    const timestamp = new Date().toISOString()
    await targets.save({
      month: '2026-10',
      type: 'side',
      amount: 100000,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    await targets.save({
      month: '2026-09',
      type: 'total',
      amount: 500000,
      createdAt: timestamp,
      updatedAt: timestamp,
    })

    expect(await targets.getForMonth('2026-11', 'side')).toMatchObject({
      month: '2026-10',
      amount: 100000,
    })
    expect(await targets.getForMonth('2026-11', 'total')).toMatchObject({
      month: '2026-09',
      amount: 500000,
    })
    await expect(
      targets.save({
        month: '2026-11',
        type: 'side',
        amount: 0,
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
    ).rejects.toThrow('目标金额')
  })
})

function createTransaction(
  overrides: Partial<Transaction> = {},
): Transaction {
  const timestamp = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    type: 'expense',
    amount: 2500,
    categoryId: 'expense-food',
    incomeSourceId: null,
    note: '午餐',
    transactionDate: '2026-11-30',
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  }
}
