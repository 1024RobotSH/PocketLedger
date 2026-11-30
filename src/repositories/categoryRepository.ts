import { database, type PocketLedgerDatabase } from '../database/db'
import type { Category, TransactionType } from '../database/types'
import { invalidateInsightCache } from '../utils/insightCache'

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
      .sort((left, right) => left.sortOrder - right.sortOrder)
  }

  async listAvailableForIncomeSource(
    sourceId: string | null,
  ): Promise<Category[]> {
    const categories = await this.db.categories
      .where('type')
      .equals('income')
      .toArray()

    return categories
      .filter(
        (category) =>
          category.isActive &&
          (category.sourceId == null || category.sourceId === sourceId),
      )
      .sort((left, right) => left.sortOrder - right.sortOrder)
  }

  async save(category: Category): Promise<void> {
    await this.db.categories.put(category)
    invalidateInsightCache()
  }
}
