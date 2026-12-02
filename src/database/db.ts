import Dexie, { type Table } from 'dexie'
import {
  LEGACY_OTHER_INCOME_CATEGORY_IDS,
  migrateLegacyIncomeCategory,
  NEW_DEFAULT_INCOME_CATEGORIES,
} from './seedData'
import type {
  Category,
  IncomeSource,
  IncomeTarget,
  Setting,
  Transaction,
} from './types'

export const DATABASE_NAME = 'pocket-ledger'
export const DATABASE_SCHEMA_VERSION = 6

const stores = {
  transactions:
    '&id,transactionDate,type,categoryId,incomeSourceId,deletedAt,[type+transactionDate],[incomeSourceId+transactionDate]',
  categories: '&id,type,sourceId,sortOrder,isActive,[type+sourceId]',
  incomeSources: '&id,sortOrder,isActive',
  incomeTargets: '&[month+type],month,type',
  settings: '&key',
}

export class PocketLedgerDatabase extends Dexie {
  transactions!: Table<Transaction, string>
  categories!: Table<Category, string>
  incomeSources!: Table<IncomeSource, string>
  incomeTargets!: Table<IncomeTarget, [string, string]>
  settings!: Table<Setting, string>

  constructor(name = DATABASE_NAME) {
    super(name)

    this.version(1).stores(stores)
    this.version(2)
      .stores(stores)
      .upgrade(async (transaction) => {
        const categoriesTable = transaction.table('categories')
        const categories = await categoriesTable.toArray()
        const now = new Date().toISOString()
        await categoriesTable.bulkPut(
          categories.map((category) => ({
            ...category,
            ...migrateLegacyIncomeCategory(category),
          })),
        )

        const existingIds = new Set(categories.map((category) => category.id))
        const newCategories = NEW_DEFAULT_INCOME_CATEGORIES
          .filter(({ id }) => !existingIds.has(id))
          .map((category) => ({
            ...category,
            createdAt: now,
            updatedAt: now,
          }))
        if (newCategories.length > 0) {
          await categoriesTable.bulkAdd(newCategories)
        }
      })
    this.version(3)
      .stores(stores)
      .upgrade(async (transaction) => {
        const categoriesTable = transaction.table('categories')
        const transactionsTable = transaction.table('transactions')
        const now = new Date().toISOString()

        for (const id of LEGACY_OTHER_INCOME_CATEGORY_IDS) {
          const category = await categoriesTable.get(id)
          if (!category) continue

          const hasTransactions =
            (await transactionsTable
              .where('categoryId')
              .equals(id)
              .count()) > 0
          if (hasTransactions) {
            await categoriesTable.put({
              ...category,
              isActive: false,
              updatedAt: now,
            })
          } else {
            await categoriesTable.delete(id)
          }
        }
      })
    this.version(4)
      .stores(stores)
      .upgrade(async (transaction) => {
        const categoriesTable = transaction.table('categories')
        const expenseCategories = (
          await categoriesTable.where('type').equals('expense').toArray()
        ).sort(
          (left, right) =>
            left.sortOrder - right.sortOrder ||
            left.name.localeCompare(right.name) ||
            left.id.localeCompare(right.id),
        )
        const targetIndex = expenseCategories.findIndex(
          ({ id }) => id === 'expense-other',
        )
        if (targetIndex < 0) return

        const [target] = expenseCategories.splice(targetIndex, 1)
        expenseCategories.splice(Math.min(4, expenseCategories.length), 0, target)
        const now = new Date().toISOString()
        await categoriesTable.bulkPut(
          expenseCategories.map((category, sortOrder) => ({
            ...category,
            ...(category.id === 'expense-other'
              ? { name: '培训机构', icon: '🏫' }
              : {}),
            sortOrder,
            updatedAt: now,
          })),
        )
      })
    this.version(5)
      .stores(stores)
      .upgrade(async (transaction) => {
        const categoriesTable = transaction.table('categories')
        const category = await categoriesTable.get('expense-other')
        if (!category) return
        await categoriesTable.put({
          ...category,
          name: '培训',
          updatedAt: new Date().toISOString(),
        })
      })
    this.version(6)
      .stores(stores)
      .upgrade(async (transaction) => {
        // 统一四个收入渠道分组的名称与图标
        const incomeSourcesTable = transaction.table('incomeSources')
        const unified: Record<string, { name: string; icon: string }> = {
          wechat: { name: '公众号', icon: '📣' },
          zhihu: { name: '知乎平台', icon: '✒️' },
          other: { name: '其他收入', icon: '🧩' },
        }
        for (const [id, meta] of Object.entries(unified)) {
          const source = await incomeSourcesTable.get(id)
          if (!source) continue
          await incomeSourcesTable.put({
            ...source,
            ...meta,
            updatedAt: new Date().toISOString(),
          })
        }
      })
  }
}

export const database = new PocketLedgerDatabase()
