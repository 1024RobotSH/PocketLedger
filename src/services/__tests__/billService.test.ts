import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Transaction } from '../../database/types'
import { PocketLedgerDatabase } from '../../database/db'
import { initializeDatabase } from '../../database/initialize'
import { CategoryRepository } from '../../repositories/categoryRepository'
import { IncomeSourceRepository } from '../../repositories/incomeSourceRepository'
import { TransactionRepository } from '../../repositories/transactionRepository'
import {
  deleteBill,
  listDeletedBills,
  listBills,
  permanentlyDeleteBill,
  restoreBill,
  updateBill,
} from '../billService'

describe('billService', () => {
  let db: PocketLedgerDatabase
  let transactions: TransactionRepository

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`bill-service-${crypto.randomUUID()}`)
    await db.open()
    await initializeDatabase(db)
    transactions = new TransactionRepository(db)
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('filters by date, type, source, amount and searchable related names', async () => {
    await transactions.add(
      makeTransaction({
        id: 'zhihu-income',
        type: 'income',
        amount: 12500,
        categoryId: 'zhihu-zizhi',
        incomeSourceId: 'zhihu',
        note: '本月结算',
        transactionDate: '2026-11-15',
      }),
    )
    await transactions.add(
      makeTransaction({
        id: 'regular-income',
        type: 'income',
        amount: 50000,
        categoryId: 'income-salary',
        transactionDate: '2026-11-01',
      }),
    )
    await transactions.add(
      makeTransaction({
        id: 'expense',
        type: 'expense',
        amount: 2500,
        categoryId: 'expense-food',
        transactionDate: '2026-10-30',
      }),
    )

    const repositories = createRepositories(db)
    const filtered = await listBills(
      {
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        type: 'income',
        incomeSourceId: 'zhihu',
        minAmount: 10000,
        keyword: '知乎',
      },
      1,
      repositories,
    )
    const unspecifiedSource = await listBills(
      { incomeSourceId: null },
      1,
      repositories,
    )

    expect(filtered.items.map(({ transaction }) => transaction.id)).toEqual([
      'zhihu-income',
    ])
    expect(unspecifiedSource.items.map(({ transaction }) => transaction.id))
      .toEqual(['regular-income'])
  })

  it('limits each page to 50 and reports remaining results', async () => {
    const timestamp = new Date().toISOString()
    await db.transactions.bulkAdd(
      Array.from({ length: 51 }, (_, index) =>
        makeTransaction({
          id: `page-${index}`,
          createdAt: timestamp,
          updatedAt: timestamp,
        }),
      ),
    )

    const repositories = createRepositories(db)
    const firstPage = await listBills({}, 1, repositories)
    const secondPage = await listBills({}, 2, repositories)

    expect(firstPage.items).toHaveLength(50)
    expect(firstPage.pageSize).toBe(50)
    expect(firstPage.total).toBe(51)
    expect(firstPage.hasMore).toBe(true)
    expect(secondPage.items).toHaveLength(1)
    expect(secondPage.hasMore).toBe(false)
  })

  it('rejects invalid date, amount and page filters', async () => {
    const repositories = createRepositories(db)
    await expect(
      listBills({ startDate: '2026-02-30' }, 1, repositories),
    ).rejects.toThrow('开始日期')
    await expect(
      listBills({ minAmount: 200, maxAmount: 100 }, 1, repositories),
    ).rejects.toThrow('最低金额')
    await expect(listBills({}, 0, repositories)).rejects.toThrow('页码')
  })

  it('updates valid bills and cycles through delete, restore and permanent delete', async () => {
    const transaction = makeTransaction({ id: 'editable' })
    await transactions.add(transaction)
    const repositories = createRepositories(db)

    const updated = await updateBill(
      transaction.id,
      {
        amount: 4200,
        categoryId: 'expense-transport',
        incomeSourceId: null,
        note: '地铁',
        transactionDate: '2026-11-29',
        transactionTime: '09:30',
      },
      transactions,
    )
    expect(updated).toMatchObject({
      amount: 4200,
      categoryId: 'expense-transport',
      note: '地铁',
      transactionDate: '2026-11-29',
    })

    await expect(
      updateBill(
        transaction.id,
        { ...updated, categoryId: 'zhihu-zizhi' },
        transactions,
      ),
    ).rejects.toThrow('分类与收支类型不匹配')
    await expect(
      permanentlyDeleteBill(transaction.id, transactions),
    ).rejects.toThrow('只能彻底删除回收站')

    await deleteBill(transaction.id, transactions)
    expect(await listBills({}, 1, repositories)).toMatchObject({ total: 0 })
    await restoreBill(transaction.id, transactions)
    expect(await transactions.getById(transaction.id)).toBeDefined()

    await deleteBill(transaction.id, transactions)
    await permanentlyDeleteBill(transaction.id, transactions)
    expect(await transactions.getIncludingDeleted(transaction.id)).toBeUndefined()
  })

  it('keeps deleted bills out of active lists and exposes their related details in the recycle bin', async () => {
    const transaction = makeTransaction({
      id: 'deleted-income',
      type: 'income',
      categoryId: 'zhihu-zizhi',
      incomeSourceId: 'zhihu',
    })
    await transactions.add(transaction)
    await deleteBill(transaction.id, transactions)

    const repositories = createRepositories(db)
    expect(await listBills({}, 1, repositories)).toMatchObject({ total: 0 })
    expect(await listDeletedBills(repositories)).toMatchObject([
      {
        transaction: { id: transaction.id },
        category: { name: '致知计划' },
        incomeSource: { name: '知乎平台' },
      },
    ])
  })
})

function createRepositories(db: PocketLedgerDatabase) {
  return {
    transactions: new TransactionRepository(db),
    categories: new CategoryRepository(db),
    incomeSources: new IncomeSourceRepository(db),
  }
}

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
