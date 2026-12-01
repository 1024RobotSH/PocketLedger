import { database, type PocketLedgerDatabase } from '../database/db'
import type {
  Category,
  IncomeCategoryGroup,
  IncomeSource,
  TransactionType,
} from '../database/types'
import { invalidateInsightCache } from '../utils/insightCache'

const incomeGroupOrder: Record<IncomeCategoryGroup, number> = {
  basic: 0,
  wechat: 1,
  zhihu: 2,
  other: 3,
}

export function compareIncomeCategories(
  left: Category,
  right: Category,
  sources: readonly Pick<IncomeSource, 'id'>[],
): number {
  const groupDifference =
    incomeGroupOrder[left.incomeGroup ?? 'other'] -
    incomeGroupOrder[right.incomeGroup ?? 'other']
  if (groupDifference !== 0) return groupDifference

  const sourceOrder = (category: Category) =>
    category.sourceId == null
      ? -1
      : sources.findIndex((source) => source.id === category.sourceId)
  const sourceDifference = sourceOrder(left) - sourceOrder(right)
  if (sourceDifference !== 0) return sourceDifference
  return left.sortOrder - right.sortOrder || left.id.localeCompare(right.id)
}

export class CategoryRepository {
  private readonly db: PocketLedgerDatabase

  constructor(db: PocketLedgerDatabase = database) {
    this.db = db
  }

  async getById(id: string): Promise<Category | undefined> {
    return this.db.categories.get(id)
  }

  async listByType(
    type: TransactionType,
    activeOnly = true,
  ): Promise<Category[]> {
    const categories = await this.db.categories.where('type').equals(type).toArray()
    return categories
      .filter((category) => !activeOnly || category.isActive)
      .sort(
        (left, right) =>
          left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
      )
  }

  async listAvailableForIncomeSource(
    sourceId: string | null,
  ): Promise<Category[]> {
    const [categories, sources] = await Promise.all([
      this.db.categories.where('type').equals('income').toArray(),
      this.db.incomeSources.toArray().then((items) =>
        items.sort(
          (left, right) =>
            left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
        ),
      ),
    ])

    return categories
      .filter(
        (category) =>
          category.isActive &&
          (category.sourceId == null || category.sourceId === sourceId),
      )
      .sort((left, right) => compareIncomeCategories(left, right, sources))
  }

  async listByIncomeGroup(
    group: IncomeCategoryGroup,
  ): Promise<Category[]> {
    const categories = await this.db.categories.where('type').equals('income').toArray()
    return categories
      .filter(
        (category) => category.isActive && category.incomeGroup === group,
      )
      .sort(
        (left, right) =>
          left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
      )
  }

  async save(category: Category): Promise<void> {
    await this.db.categories.put(category)
    invalidateInsightCache()
  }
}
