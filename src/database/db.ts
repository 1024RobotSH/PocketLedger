import Dexie, { type Table } from 'dexie'
import type {
  Category,
  IncomeSource,
  IncomeTarget,
  Setting,
  Transaction,
} from './types'

export const DATABASE_NAME = 'pocket-ledger'
export const DATABASE_SCHEMA_VERSION = 1

export class PocketLedgerDatabase extends Dexie {
  transactions!: Table<Transaction, string>
  categories!: Table<Category, string>
  incomeSources!: Table<IncomeSource, string>
  incomeTargets!: Table<IncomeTarget, [string, string]>
  settings!: Table<Setting, string>

  constructor(name = DATABASE_NAME) {
    super(name)

    this.version(DATABASE_SCHEMA_VERSION).stores({
      transactions:
        '&id,transactionDate,type,categoryId,incomeSourceId,deletedAt,[type+transactionDate],[incomeSourceId+transactionDate]',
      categories: '&id,type,sourceId,sortOrder,isActive,[type+sourceId]',
      incomeSources: '&id,sortOrder,isActive',
      incomeTargets: '&[month+type],month,type',
      settings: '&key',
    })
  }
}

export const database = new PocketLedgerDatabase()
