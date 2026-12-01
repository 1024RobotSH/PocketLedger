import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PocketLedgerDatabase } from '../db'
import { initializeDatabase } from '../initialize'
import { DEFAULT_EXPENSE_CATEGORIES } from '../seedData'

describe('database initialization', () => {
  let db: PocketLedgerDatabase
  let legacyDb: Dexie | undefined
  let upgradedDb: PocketLedgerDatabase | undefined

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`initialization-${crypto.randomUUID()}`)
    await db.open()
  })

  afterEach(async () => {
    db.close()
    await db.delete()
    legacyDb?.close()
    if (upgradedDb) {
      upgradedDb.close()
      await upgradedDb.delete()
    }
  })

  it('seeds default data once and writes the initialized marker', async () => {
    await initializeDatabase(db)
    const categoryCount = await db.categories.count()
    const sourceCount = await db.incomeSources.count()

    await initializeDatabase(db)

    expect(await db.categories.count()).toBe(categoryCount)
    expect(await db.incomeSources.count()).toBe(sourceCount)
    expect((await db.settings.get('initialized'))?.value).toBe(true)
    expect((await db.settings.get('showEmoji'))?.value).toBe(true)
    expect(await db.categories.get('wechat-traffic')).toMatchObject({
      type: 'income',
      sourceId: 'wechat',
      incomeGroup: 'wechat',
      name: '流量主',
    })
    expect(await db.categories.get('income-rent')).toMatchObject({
      incomeGroup: 'basic',
      name: '租金',
    })
    expect(await db.categories.get('zhihu-comment-plan')).toMatchObject({
      incomeGroup: 'zhihu',
      sourceId: 'zhihu',
      name: '评论计划',
    })
    expect(await db.categories.get('income-part-time')).toBeUndefined()
    expect(await db.categories.get('income-other')).toBeUndefined()
    expect(await db.categories.get('wechat-other')).toBeUndefined()
    expect(await db.categories.get('zhihu-platform-other')).toBeUndefined()
    expect(await db.categories.get('zhihu-other')).toBeUndefined()
  })

  it('repairs missing defaults without replacing an existing category', async () => {
    await db.categories.put({
      id: 'expense-food',
      name: '我改过的餐饮',
      type: 'expense',
      sourceId: null,
      incomeGroup: null,
      icon: '🍜',
      color: '#DC2626',
      sortOrder: 0,
      isDefault: true,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })

    await initializeDatabase(db)

    expect((await db.categories.get('expense-food'))?.name).toBe('我改过的餐饮')
    expect(await db.categories.get('expense-other')).toBeDefined()
    const expenses = await db.categories.where('type').equals('expense').toArray()
    expenses.sort((left, right) => left.sortOrder - right.sortOrder)
    expect(expenses[4]).toMatchObject({
      id: 'expense-other',
      name: '培训',
      icon: '🏫',
    })
  })

  it('upgrades existing categories without breaking historical bill links', async () => {
    const databaseName = `upgrade-${crypto.randomUUID()}`
    legacyDb = new Dexie(databaseName)
    legacyDb.version(1).stores({
      transactions:
        '&id,transactionDate,type,categoryId,incomeSourceId,deletedAt,[type+transactionDate],[incomeSourceId+transactionDate]',
      categories: '&id,type,sourceId,sortOrder,isActive,[type+sourceId]',
      incomeSources: '&id,sortOrder,isActive',
      incomeTargets: '&[month+type],month,type',
      settings: '&key',
    })
    await legacyDb.open()
    const timestamp = new Date().toISOString()
    const legacyExpenseOrder = [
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
      'expense-gifts',
      'expense-other',
    ]
    const legacyExpenses = legacyExpenseOrder.map((id, sortOrder) => {
      const seed = DEFAULT_EXPENSE_CATEGORIES.find(
        (category) => category.id === id,
      )
      if (!seed) throw new Error(`Missing expense category seed: ${id}`)
      return {
        ...seed,
        name: id === 'expense-other' ? '其他' : seed.name,
        icon: id === 'expense-other' ? '✨' : seed.icon,
        sortOrder,
        createdAt: timestamp,
        updatedAt: timestamp,
      }
    })
    await legacyDb.table('categories').bulkAdd(legacyExpenses)
    await legacyDb.table('categories').add({
      id: 'wechat-traffic',
      name: '平台流量收益',
      type: 'income',
      sourceId: 'wechat',
      icon: '📊',
      color: '#15803D',
      sortOrder: 0,
      isDefault: true,
      isActive: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    await legacyDb.table('transactions').add({
      id: 'legacy-bill',
      type: 'income',
      amount: 1000,
      categoryId: 'wechat-traffic',
      incomeSourceId: 'wechat',
      note: '',
      transactionDate: '2026-01-01',
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    legacyDb.close()

    upgradedDb = new PocketLedgerDatabase(databaseName)
    await upgradedDb.open()

    expect(await upgradedDb.categories.get('wechat-traffic')).toMatchObject({
      name: '流量主',
      incomeGroup: 'wechat',
    })
    expect(await upgradedDb.categories.get('income-rent')).toMatchObject({
      incomeGroup: 'basic',
    })
    expect(await upgradedDb.categories.get('expense-other')).toMatchObject({
      name: '培训',
      icon: '🏫',
      sortOrder: 4,
    })
    const upgradedExpenses = await upgradedDb.categories
      .where('type')
      .equals('expense')
      .toArray()
    upgradedExpenses.sort((left, right) => left.sortOrder - right.sortOrder)
    expect(upgradedExpenses[4].id).toBe('expense-other')
    expect(await upgradedDb.transactions.get('legacy-bill')).toMatchObject({
      categoryId: 'wechat-traffic',
    })
  })

  it('removes obsolete defaults while preserving categories with history', async () => {
    const databaseName = `cleanup-${crypto.randomUUID()}`
    legacyDb = new Dexie(databaseName)
    legacyDb.version(2).stores({
      transactions:
        '&id,transactionDate,type,categoryId,incomeSourceId,deletedAt,[type+transactionDate],[incomeSourceId+transactionDate]',
      categories: '&id,type,sourceId,sortOrder,isActive,[type+sourceId]',
      incomeSources: '&id,sortOrder,isActive',
      incomeTargets: '&[month+type],month,type',
      settings: '&key',
    })
    await legacyDb.open()
    const timestamp = new Date().toISOString()
    await legacyDb.table('categories').bulkAdd([
      {
        id: 'income-part-time',
        name: '兼职',
        type: 'income',
        sourceId: null,
        incomeGroup: 'other',
        icon: '💻',
        color: '#16A34A',
        sortOrder: 0,
        isDefault: true,
        isActive: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
      {
        id: 'wechat-other',
        name: '其他',
        type: 'income',
        sourceId: 'wechat',
        incomeGroup: 'other',
        icon: '✨',
        color: '#15803D',
        sortOrder: 0,
        isDefault: true,
        isActive: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    ])
    await legacyDb.table('transactions').add({
      id: 'legacy-other-income',
      type: 'income',
      amount: 1000,
      categoryId: 'wechat-other',
      incomeSourceId: 'wechat',
      note: '',
      transactionDate: '2026-01-01',
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    legacyDb.close()

    upgradedDb = new PocketLedgerDatabase(databaseName)
    await upgradedDb.open()

    expect(await upgradedDb.categories.get('income-part-time')).toBeUndefined()
    expect(await upgradedDb.categories.get('wechat-other')).toMatchObject({
      isActive: false,
    })
    expect(await upgradedDb.transactions.get('legacy-other-income')).toMatchObject({
      categoryId: 'wechat-other',
    })
  })
})
