import { database, type PocketLedgerDatabase } from '../database/db'
import type { Setting } from '../database/types'
import { invalidateInsightCache } from '../utils/insightCache'

export class SettingsRepository {
  private readonly db: PocketLedgerDatabase

  constructor(db: PocketLedgerDatabase = database) {
    this.db = db
  }

  async get(key: string): Promise<unknown> {
    const setting = await this.db.settings.get(key)
    return setting?.value
  }

  async list(): Promise<Setting[]> {
    return this.db.settings.toArray()
  }

  async set(key: string, value: unknown): Promise<void> {
    await this.db.settings.put({
      key,
      value,
      updatedAt: new Date().toISOString(),
    })
    invalidateInsightCache()
  }

  async remove(key: string): Promise<void> {
    await this.db.settings.delete(key)
    invalidateInsightCache()
  }
}
