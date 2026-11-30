import { database, type PocketLedgerDatabase } from '../database/db'
import {
  DEFAULT_CATEGORIES,
  DEFAULT_INCOME_SOURCES,
} from '../database/seedData'
import type { Category, IncomeSource, Setting } from '../database/types'

const initialSettings: Array<Pick<Setting, 'key' | 'value'>> = [
  { key: 'defaultCurrency', value: 'CNY' },
  { key: 'defaultTransactionType', value: 'expense' },
  { key: 'themeMode', value: 'system' },
  { key: 'showEmoji', value: true },
]

export class InitializationRepository {
  private readonly db: PocketLedgerDatabase

  constructor(db: PocketLedgerDatabase = database) {
    this.db = db
  }

  async initialize(): Promise<void> {
    const initializedAt = new Date().toISOString()

    await this.db.transaction(
      'rw',
      this.db.categories,
      this.db.incomeSources,
      this.db.settings,
      async () => {
        const marker = await this.db.settings.get('initialized')
        if (marker?.value === true) return

        const existingCategories = new Set(
          (await this.db.categories.toCollection().primaryKeys()).map(String),
        )
        const missingCategories: Category[] = DEFAULT_CATEGORIES.filter(
          ({ id }) => !existingCategories.has(id),
        ).map((category) => ({
          ...category,
          createdAt: initializedAt,
          updatedAt: initializedAt,
        }))

        const existingSources = new Set(
          (await this.db.incomeSources.toCollection().primaryKeys()).map(String),
        )
        const missingSources: IncomeSource[] = DEFAULT_INCOME_SOURCES.filter(
          ({ id }) => !existingSources.has(id),
        ).map((source) => ({
          ...source,
          createdAt: initializedAt,
          updatedAt: initializedAt,
        }))

        if (missingCategories.length > 0) {
          await this.db.categories.bulkAdd(missingCategories)
        }
        if (missingSources.length > 0) {
          await this.db.incomeSources.bulkAdd(missingSources)
        }

        for (const { key, value } of initialSettings) {
          if (!(await this.db.settings.get(key))) {
            await this.db.settings.add({ key, value, updatedAt: initializedAt })
          }
        }
        await this.db.settings.put({
          key: 'initialized',
          value: true,
          updatedAt: initializedAt,
        })
      },
    )
  }
}
