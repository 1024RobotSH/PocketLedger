import {
  DEFAULT_CATEGORIES,
  DEFAULT_INCOME_SOURCES,
} from '../database/seedData'
import { database, type PocketLedgerDatabase } from '../database/db'
import type {
  Category,
  IncomeCategoryGroup,
  IncomeSource,
  TransactionType,
} from '../database/types'
import { invalidateInsightCache } from '../utils/insightCache'

export interface ManagedCategory extends Category {
  transactionCount: number
}

export interface ManagedIncomeSource extends IncomeSource {
  transactionCount: number
}

export interface CategoryDraft {
  name: string
  type: TransactionType
  sourceId: string | null
  incomeGroup: IncomeCategoryGroup | null
  icon: string
  color: string
}

export interface IncomeSourceDraft {
  name: string
  icon: string
  color: string
}

export class ManagementValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ManagementValidationError'
  }
}

export class ManagementService {
  private readonly db: PocketLedgerDatabase

  constructor(db: PocketLedgerDatabase = database) {
    this.db = db
  }

  async listCategories(): Promise<ManagedCategory[]> {
    const [categories, transactions] = await Promise.all([
      this.db.categories.toArray(),
      this.db.transactions.toArray(),
    ])
    const counts = countBy(transactions, (transaction) => transaction.categoryId)
    return categories
      .map((category) => ({
        ...category,
        transactionCount: counts.get(category.id) ?? 0,
      }))
      .sort(compareCategories)
  }

  async listIncomeSources(): Promise<ManagedIncomeSource[]> {
    const [sources, transactions] = await Promise.all([
      this.db.incomeSources.toArray(),
      this.db.transactions.toArray(),
    ])
    const counts = countBy(
      transactions.filter((transaction) => transaction.type === 'income'),
      (transaction) => transaction.incomeSourceId ?? null,
    )
    return sources
      .map((source) => ({
        ...source,
        transactionCount: counts.get(source.id) ?? 0,
      }))
      .sort(
        (left, right) =>
          left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
      )
  }

  async saveCategory(draft: CategoryDraft, id?: string): Promise<Category> {
    const name = validateName(draft.name, '分类名称')
    validatePresentation(draft.icon, draft.color)
    if (draft.type !== 'income' && draft.type !== 'expense') {
      throw new ManagementValidationError('分类收支类型无效')
    }

    const sourceId = draft.type === 'income' ? draft.sourceId || null : null
    const incomeGroup =
      draft.type === 'income' ? draft.incomeGroup : null
    if (
      draft.type === 'income' &&
      incomeGroup !== 'basic' &&
      incomeGroup !== 'wechat' &&
      incomeGroup !== 'zhihu' &&
      incomeGroup !== 'other'
    ) {
      throw new ManagementValidationError('收入分类组无效')
    }
    const category = await this.db.transaction(
      'rw',
      this.db.categories,
      this.db.incomeSources,
      this.db.transactions,
      async () => {
        const [existingCategories, sources] = await Promise.all([
          this.db.categories.toArray(),
          this.db.incomeSources.toArray(),
        ])
        if (sourceId && !sources.some((source) => source.id === sourceId)) {
          throw new ManagementValidationError('所选收入渠道不存在')
        }
        if (
          existingCategories.some(
            (item) =>
              item.id !== id &&
              item.type === draft.type &&
              (item.sourceId ?? null) === sourceId &&
              item.incomeGroup === incomeGroup &&
              item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
          )
        ) {
          throw new ManagementValidationError('该分类范围内已有同名分类')
        }

        const previous = id
          ? existingCategories.find((item) => item.id === id)
          : undefined
        if (id && !previous) throw new ManagementValidationError('分类不存在')
        const history = previous
          ? await this.db.transactions
              .where('categoryId')
              .equals(previous.id)
              .toArray()
          : []
        if (
          sourceId &&
          history.some((transaction) => transaction.incomeSourceId !== sourceId)
        ) {
          throw new ManagementValidationError(
            '分类已有账单不属于所选收入渠道，请先迁移账单或保留原渠道',
          )
        }
        if (
          draft.type !== 'income' &&
          history.some((transaction) => transaction.type !== 'expense')
        ) {
          throw new ManagementValidationError('已有账单类型与支出分类不匹配')
        }
        if (
          draft.type === 'income' &&
          history.some((transaction) => transaction.type !== 'income')
        ) {
          throw new ManagementValidationError('已有账单类型与收入分类不匹配')
        }

        const now = new Date().toISOString()
        const nextCategory: Category = {
          id: previous?.id ?? crypto.randomUUID(),
          name,
          type: draft.type,
          sourceId,
          incomeGroup,
          icon: draft.icon.trim(),
          color: draft.color.toUpperCase(),
          sortOrder: previous?.sortOrder ?? nextSortOrder(
            existingCategories.filter(
              (item) =>
                item.type === draft.type &&
                (item.sourceId ?? null) === sourceId &&
                item.incomeGroup === incomeGroup,
            ),
          ),
          isDefault: previous?.isDefault ?? false,
          isActive: previous?.isActive ?? true,
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
        }
        await this.db.categories.put(nextCategory)
        return nextCategory
      },
    )
    invalidateInsightCache()
    return category
  }

  async saveIncomeSource(
    draft: IncomeSourceDraft,
    id?: string,
  ): Promise<IncomeSource> {
    const name = validateName(draft.name, '渠道名称')
    validatePresentation(draft.icon, draft.color)
    const source = await this.db.transaction(
      'rw',
      this.db.incomeSources,
      async () => {
        const sources = await this.db.incomeSources.toArray()
        if (
          sources.some(
            (item) =>
              item.id !== id &&
              item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
          )
        ) {
          throw new ManagementValidationError('已有同名收入渠道')
        }
        const previous = id ? sources.find((item) => item.id === id) : undefined
        if (id && !previous) {
          throw new ManagementValidationError('收入渠道不存在')
        }
        const now = new Date().toISOString()
        const nextSource: IncomeSource = {
          id: previous?.id ?? crypto.randomUUID(),
          name,
          icon: draft.icon.trim(),
          color: draft.color.toUpperCase(),
          sortOrder: previous?.sortOrder ?? nextSortOrder(sources),
          isActive: previous?.isActive ?? true,
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
        }
        await this.db.incomeSources.put(nextSource)
        return nextSource
      },
    )
    invalidateInsightCache()
    return source
  }

  async deleteIncomeSource(
    id: string,
  ): Promise<{ transactionCount: number; categoryCount: number }> {
    const result = await this.db.transaction(
      'rw',
      this.db.incomeSources,
      this.db.categories,
      this.db.transactions,
      async () => {
        const source = await this.db.incomeSources.get(id)
        if (!source) throw new ManagementValidationError('收入渠道不存在')
        const [transactions, categories] = await Promise.all([
          this.db.transactions.where('incomeSourceId').equals(id).toArray(),
          this.db.categories.where('sourceId').equals(id).toArray(),
        ])
        if (transactions.length > 0) {
          await this.db.transactions.bulkDelete(
            transactions.map((transaction) => transaction.id),
          )
        }
        if (categories.length > 0) {
          await this.db.categories.bulkDelete(
            categories.map((category) => category.id),
          )
        }
        await this.db.incomeSources.delete(id)
        return {
          transactionCount: transactions.length,
          categoryCount: categories.length,
        }
      },
    )
    invalidateInsightCache()
    return result
  }

  async setCategoryActive(id: string, isActive: boolean): Promise<void> {
    const category = await this.db.categories.get(id)
    if (!category) throw new ManagementValidationError('分类不存在')
    if (category.isActive === isActive) return
    await this.db.categories.put({
      ...category,
      isActive,
      updatedAt: new Date().toISOString(),
    })
    invalidateInsightCache()
  }

  async setIncomeSourceActive(id: string, isActive: boolean): Promise<void> {
    const source = await this.db.incomeSources.get(id)
    if (!source) throw new ManagementValidationError('收入渠道不存在')
    if (source.isActive === isActive) return
    await this.db.incomeSources.put({
      ...source,
      isActive,
      updatedAt: new Date().toISOString(),
    })
    invalidateInsightCache()
  }

  async deleteCategory(id: string): Promise<void> {
    await this.db.transaction(
      'rw',
      this.db.categories,
      this.db.transactions,
      async () => {
        const category = await this.db.categories.get(id)
        if (!category) throw new ManagementValidationError('分类不存在')
        const transactionCount = await this.db.transactions
          .where('categoryId')
          .equals(id)
          .count()
        if (transactionCount > 0) {
          throw new ManagementValidationError(
            '该分类存在历史账单，不能直接删除；请停用或迁移账单后删除',
          )
        }
        await this.db.categories.delete(id)
      },
    )
    invalidateInsightCache()
  }

  async migrateCategoryTransactionsAndDelete(
    sourceCategoryId: string,
    destinationCategoryId: string,
  ): Promise<number> {
    if (sourceCategoryId === destinationCategoryId) {
      throw new ManagementValidationError('迁移目标不能与原分类相同')
    }
    const migratedCount = await this.db.transaction(
      'rw',
      this.db.categories,
      this.db.transactions,
      async () => {
        const [source, destination, history] = await Promise.all([
          this.db.categories.get(sourceCategoryId),
          this.db.categories.get(destinationCategoryId),
          this.db.transactions
            .where('categoryId')
            .equals(sourceCategoryId)
            .toArray(),
        ])
        if (!source || !destination) {
          throw new ManagementValidationError('迁移分类不存在')
        }
        if (!destination.isActive) {
          throw new ManagementValidationError('迁移目标分类已停用')
        }
        if (source.type !== destination.type) {
          throw new ManagementValidationError('只能迁移到相同收支类型的分类')
        }
        if (
          source.type === 'income' &&
          destination.sourceId != null &&
          history.some(
            (transaction) => transaction.incomeSourceId !== destination.sourceId,
          )
        ) {
          throw new ManagementValidationError(
            '部分账单不属于目标渠道，请选择基础收入分类',
          )
        }
        const now = new Date().toISOString()
        if (history.length > 0) {
          await this.db.transactions.bulkPut(
            history.map((transaction) => ({
              ...transaction,
              categoryId: destinationCategoryId,
              updatedAt: now,
            })),
          )
        }
        await this.db.categories.delete(sourceCategoryId)
        return history.length
      },
    )
    invalidateInsightCache()
    return migratedCount
  }

  async moveCategory(id: string, direction: -1 | 1): Promise<void> {
    await this.db.transaction('rw', this.db.categories, async () => {
      const category = await this.db.categories.get(id)
      if (!category) throw new ManagementValidationError('分类不存在')
      const group = await this.db.categories
        .where('type')
        .equals(category.type)
        .toArray()
      const siblings = group
        .filter(
          (item) => (item.sourceId ?? null) === (category.sourceId ?? null),
        )
        .filter((item) =>
          category.type === 'income'
            ? item.incomeGroup === category.incomeGroup
            : true,
        )
        .sort(compareCategories)
      const index = siblings.findIndex((item) => item.id === id)
      const adjacent = siblings[index + direction]
      if (!adjacent) return
      const now = new Date().toISOString()
      await this.db.categories.bulkPut([
        { ...category, sortOrder: adjacent.sortOrder, updatedAt: now },
        { ...adjacent, sortOrder: category.sortOrder, updatedAt: now },
      ])
    })
    invalidateInsightCache()
  }

  async moveIncomeSource(id: string, direction: -1 | 1): Promise<void> {
    await this.db.transaction('rw', this.db.incomeSources, async () => {
      const sources = (await this.db.incomeSources.toArray()).sort(
        (left, right) =>
          left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
      )
      const index = sources.findIndex((source) => source.id === id)
      if (index < 0) throw new ManagementValidationError('收入渠道不存在')
      const adjacent = sources[index + direction]
      if (!adjacent) return
      const source = sources[index]
      const now = new Date().toISOString()
      await this.db.incomeSources.bulkPut([
        { ...source, sortOrder: adjacent.sortOrder, updatedAt: now },
        { ...adjacent, sortOrder: source.sortOrder, updatedAt: now },
      ])
    })
    invalidateInsightCache()
  }

  async restoreDefaults(): Promise<void> {
    await this.db.transaction(
      'rw',
      this.db.categories,
      this.db.incomeSources,
      this.db.transactions,
      async () => {
        const [categories, sources, transactions] = await Promise.all([
          this.db.categories.toArray(),
          this.db.incomeSources.toArray(),
          this.db.transactions.toArray(),
        ])
        const categoryCounts = countBy(
          transactions,
          (transaction) => transaction.categoryId,
        )
        const sourceCounts = countBy(
          transactions.filter((transaction) => transaction.type === 'income'),
          (transaction) => transaction.incomeSourceId ?? null,
        )
        const now = new Date().toISOString()
        const currentCategories = new Map(
          categories.map((category) => [category.id, category]),
        )
        const currentSources = new Map(sources.map((source) => [source.id, source]))

        const nextCategories: Category[] = DEFAULT_CATEGORIES.map((seed) => ({
          ...seed,
          createdAt: currentCategories.get(seed.id)?.createdAt ?? now,
          updatedAt: now,
        }))
        const defaultCategoryIds = new Set(
          DEFAULT_CATEGORIES.map((category) => category.id),
        )
        for (const category of categories) {
          if (
            !defaultCategoryIds.has(category.id) &&
            (categoryCounts.get(category.id) ?? 0) > 0
          ) {
            nextCategories.push(category)
          }
        }

        const nextSources: IncomeSource[] = DEFAULT_INCOME_SOURCES.map((seed) => ({
          ...seed,
          createdAt: currentSources.get(seed.id)?.createdAt ?? now,
          updatedAt: now,
        }))
        for (const source of sources) {
          if (
            !DEFAULT_INCOME_SOURCES.some((seed) => seed.id === source.id) &&
            (sourceCounts.get(source.id) ?? 0) > 0
          ) {
            nextSources.push(source)
          }
        }

        normalizeCategorySortOrder(nextCategories)
        nextSources
          .sort(
            (left, right) =>
              left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
          )
          .forEach((source, index) => {
            source.sortOrder = index
          })

        await this.db.categories.clear()
        await this.db.incomeSources.clear()
        await this.db.categories.bulkAdd(nextCategories)
        await this.db.incomeSources.bulkAdd(nextSources)
      },
    )
    invalidateInsightCache()
  }
}

function validateName(value: string, label: string): string {
  const name = value.trim()
  if (!name) throw new ManagementValidationError(`${label}不能为空`)
  if (name.length > 24) {
    throw new ManagementValidationError(`${label}不能超过 24 个字符`)
  }
  return name
}

function validatePresentation(icon: string, color: string): void {
  if (!icon.trim() || icon.trim().length > 8) {
    throw new ManagementValidationError('图标不能为空且最多 8 个字符')
  }
  if (!/^#[0-9A-Fa-f]{6}$/.test(color)) {
    throw new ManagementValidationError('颜色格式无效')
  }
}

function nextSortOrder(items: Array<{ sortOrder: number }>): number {
  return items.reduce((maximum, item) => Math.max(maximum, item.sortOrder), -1) + 1
}

function compareCategories(left: Category, right: Category): number {
  return (
    left.sortOrder - right.sortOrder ||
    left.name.localeCompare(right.name) ||
    left.id.localeCompare(right.id)
  )
}

function countBy<T, K>(
  items: T[],
  getKey: (item: T) => K,
): Map<K, number> {
  const counts = new Map<K, number>()
  for (const item of items) {
    const key = getKey(item)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

function normalizeCategorySortOrder(categories: Category[]): void {
  const groups = new Map<string, Category[]>()
  for (const category of categories) {
    const key = `${category.type}:${category.incomeGroup ?? ''}:${category.sourceId ?? ''}`
    const group = groups.get(key) ?? []
    group.push(category)
    groups.set(key, group)
  }
  for (const group of groups.values()) {
    group.sort(compareCategories).forEach((category, index) => {
      category.sortOrder = index
    })
  }
}
