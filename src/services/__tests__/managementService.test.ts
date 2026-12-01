import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PocketLedgerDatabase } from '../../database/db'
import { initializeDatabase } from '../../database/initialize'
import type { Transaction } from '../../database/types'
import { TransactionRepository } from '../../repositories/transactionRepository'
import {
  ManagementService,
  type CategoryDraft,
} from '../managementService'

describe('ManagementService', () => {
  let db: PocketLedgerDatabase
  let management: ManagementService
  let transactions: TransactionRepository

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`management-${crypto.randomUUID()}`)
    await db.open()
    await initializeDatabase(db)
    management = new ManagementService(db)
    transactions = new TransactionRepository(db)
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('creates, validates, edits and deactivates categories and income sources', async () => {
    const category = await management.saveCategory({
      name: '  宠物  ',
      type: 'expense',
      sourceId: null,
      incomeGroup: null,
      icon: '🐈',
      color: '#123abc',
    })
    expect(category).toMatchObject({
      name: '宠物',
      type: 'expense',
      icon: '🐈',
      color: '#123ABC',
      isActive: true,
      isDefault: false,
    })
    await expect(
      management.saveCategory({
        name: '宠物',
        type: 'expense',
        sourceId: null,
        incomeGroup: null,
        icon: '🐕',
        color: '#123456',
      }),
    ).rejects.toThrow('该分类范围内已有同名分类')
    await expect(
      management.saveCategory({
        name: '无效颜色',
        type: 'expense',
        sourceId: null,
        incomeGroup: null,
        icon: '❌',
        color: 'red',
      }),
    ).rejects.toThrow('颜色格式无效')

    await management.saveCategory(
      {
        name: '宠物日常',
        type: category.type,
        sourceId: category.sourceId ?? null,
        incomeGroup: category.incomeGroup,
        icon: category.icon,
        color: category.color,
      },
      category.id,
    )
    await management.setCategoryActive(category.id, false)
    expect(await db.categories.get(category.id)).toMatchObject({
      name: '宠物日常',
      isActive: false,
    })
    await expect(
      transactions.add(makeTransaction({ categoryId: category.id })),
    ).rejects.toThrow('停用分类不能用于新账单')

    const source = await management.saveIncomeSource({
      name: '视频平台',
      icon: '🎬',
      color: '#0066CC',
    })
    const incomeCategory = await management.saveCategory({
      name: '创作收入',
      type: 'income',
      sourceId: source.id,
      incomeGroup: 'other',
      icon: '🪙',
      color: '#0066CC',
    })
    expect(incomeCategory).toMatchObject({
      incomeGroup: 'other',
      sourceId: source.id,
    })
    await management.setIncomeSourceActive(source.id, false)
    await expect(
      transactions.add(
        makeTransaction({
          type: 'income',
          categoryId: incomeCategory.id,
          incomeSourceId: source.id,
        }),
      ),
    ).rejects.toThrow('停用收入渠道不能用于新账单')
  })

  it('counts soft-deleted history and migrates all history atomically before category deletion', async () => {
    const category = await management.saveCategory(categoryDraft('读书'))
    const transaction = makeTransaction({ categoryId: category.id })
    await transactions.add(transaction)
    await transactions.softDelete(transaction.id)

    const managedCategory = (await management.listCategories()).find(
      (item) => item.id === category.id,
    )
    expect(managedCategory?.transactionCount).toBe(1)
    await expect(management.deleteCategory(category.id)).rejects.toThrow(
      '存在历史账单',
    )

    const destination = await db.categories.get('expense-food')
    if (!destination) throw new Error('默认支出分类缺失')
    await expect(
      management.migrateCategoryTransactionsAndDelete(
        category.id,
        destination.id,
      ),
    ).resolves.toBe(1)
    expect(await db.categories.get(category.id)).toBeUndefined()
    expect(await db.transactions.get(transaction.id)).toMatchObject({
      categoryId: destination.id,
      deletedAt: expect.any(String),
    })
  })

  it('prevents moving source-specific income history to another channel category', async () => {
    const transaction = makeTransaction({
      type: 'income',
      categoryId: 'wechat-traffic',
      incomeSourceId: 'wechat',
    })
    await transactions.add(transaction)
    const zhihuCategory = await db.categories.get('zhihu-zizhi')
    if (!zhihuCategory) throw new Error('默认知乎分类缺失')
    const alternate = await management.saveCategory({
      name: '知乎收入备用',
      type: 'income',
      sourceId: 'zhihu',
      incomeGroup: 'zhihu',
      icon: '📚',
      color: '#2563EB',
    })

    await expect(
      management.migrateCategoryTransactionsAndDelete(
        'wechat-traffic',
        alternate.id,
      ),
    ).rejects.toThrow('部分账单不属于目标渠道')
    expect(await db.transactions.get(transaction.id)).toMatchObject({
      categoryId: 'wechat-traffic',
      incomeSourceId: 'wechat',
    })

    await expect(
      management.migrateCategoryTransactionsAndDelete(
        'wechat-traffic',
        zhihuCategory.id,
      ),
    ).rejects.toThrow('部分账单不属于目标渠道')
  })

  it('reorders categories and channels without crossing category groups', async () => {
    const first = await management.saveCategory(categoryDraft('首个自定义'))
    const second = await management.saveCategory(categoryDraft('第二个自定义'))
    await management.moveCategory(second.id, -1)
    const expenseCategories = (await management.listCategories()).filter(
      ({ type, sourceId }) => type === 'expense' && sourceId == null,
    )
    expect(expenseCategories.findIndex(({ id }) => id === second.id)).toBe(
      expenseCategories.findIndex(({ id }) => id === first.id) - 1,
    )

    const source = await management.saveIncomeSource({
      name: '自定义平台',
      icon: '📺',
      color: '#123456',
    })
    await management.moveIncomeSource(source.id, -1)
    const sources = await management.listIncomeSources()
    expect(sources.findIndex(({ id }) => id === source.id)).toBe(
      sources.findIndex(({ id }) => id === 'other') - 1,
    )
  })

  it('restores built-ins without deleting bills or custom categories and sources with history', async () => {
    const source = await management.saveIncomeSource({
      name: '保留的平台',
      icon: '📹',
      color: '#8844CC',
    })
    const customCategory = await management.saveCategory({
      name: '平台打赏',
      type: 'income',
      sourceId: source.id,
      incomeGroup: 'other',
      icon: '🎁',
      color: '#8844CC',
    })
    const disposable = await management.saveCategory(categoryDraft('临时分类'))
    const defaultCategory = await db.categories.get('expense-food')
    if (!defaultCategory) throw new Error('默认支出分类缺失')
    await db.categories.put({
      ...defaultCategory,
      name: '自定义餐饮',
      isActive: false,
    })
    await transactions.add(
      makeTransaction({
        type: 'income',
        categoryId: customCategory.id,
        incomeSourceId: source.id,
      }),
    )
    const retiredDefault = await db.categories.get('income-investment')
    if (!retiredDefault) throw new Error('默认收入分类缺失')
    await db.categories.put({
      ...retiredDefault,
      id: 'income-part-time',
      name: '兼职',
      isActive: false,
    })
    await db.transactions.put(
      makeTransaction({
        id: 'retired-default-history',
        type: 'income',
        categoryId: 'income-part-time',
      }),
    )

    await management.restoreDefaults()
    expect(await db.transactions.count()).toBe(2)
    expect(await db.categories.get(disposable.id)).toBeUndefined()
    expect(await db.categories.get(customCategory.id)).toMatchObject({
      name: '平台打赏',
      isActive: true,
      sourceId: source.id,
    })
    expect(await db.incomeSources.get(source.id)).toMatchObject({
      name: '保留的平台',
    })
    expect(await db.categories.get('expense-food')).toMatchObject({
      name: '餐饮',
      isActive: true,
    })
    expect(await db.categories.get('income-part-time')).toMatchObject({
      name: '兼职',
      isActive: false,
      isDefault: true,
    })
  })

  it('rejects category source changes that conflict with existing bills', async () => {
    const transaction = makeTransaction({
      type: 'income',
      categoryId: 'wechat-traffic',
      incomeSourceId: 'wechat',
    })
    await transactions.add(transaction)

    await expect(
      management.saveCategory(
        {
          name: '平台流量收益',
          type: 'income',
          sourceId: 'zhihu',
          incomeGroup: 'wechat',
          icon: '📊',
          color: '#15803D',
        },
        'wechat-traffic',
      ),
    ).rejects.toThrow('已有账单不属于所选收入渠道')
  })
})

function categoryDraft(name: string): CategoryDraft {
  return {
    name,
    type: 'expense',
    sourceId: null,
    incomeGroup: null,
    icon: '🏷️',
    color: '#6B7280',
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
