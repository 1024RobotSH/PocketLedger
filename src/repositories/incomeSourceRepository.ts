import { database, type PocketLedgerDatabase } from '../database/db'
import type { IncomeSource } from '../database/types'
import { invalidateInsightCache } from '../utils/insightCache'

export class IncomeSourceRepository {
  private readonly db: PocketLedgerDatabase

  constructor(db: PocketLedgerDatabase = database) {
    this.db = db
  }

  async getById(id: string): Promise<IncomeSource | undefined> {
    return this.db.incomeSources.get(id)
  }

  async list(activeOnly = true): Promise<IncomeSource[]> {
    const sources = await this.db.incomeSources.orderBy('sortOrder').toArray()
    return activeOnly
      ? sources.filter((source) => source.isActive)
      : sources
  }

  async save(source: IncomeSource): Promise<void> {
    await this.db.incomeSources.put(source)
    invalidateInsightCache()
  }
}
