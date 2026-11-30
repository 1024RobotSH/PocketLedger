import { database, type PocketLedgerDatabase } from '../database/db'
import type {
  BackupTotals,
  Category,
  IncomeSource,
  IncomeTarget,
  Setting,
  Transaction,
} from '../database/types'
import { invalidateInsightCache } from '../utils/insightCache'

export interface BackupSnapshot {
  transactions: Transaction[]
  categories: Category[]
  incomeSources: IncomeSource[]
  incomeTargets: IncomeTarget[]
  settings: Setting[]
}

export class BackupRepository {
  private readonly db: PocketLedgerDatabase

  constructor(db: PocketLedgerDatabase = database) {
    this.db = db
  }

  async getSnapshot(): Promise<BackupSnapshot> {
    const [transactions, categories, incomeSources, incomeTargets, settings] =
      await Promise.all([
        this.db.transactions.toArray(),
        this.db.categories.toArray(),
        this.db.incomeSources.toArray(),
        this.db.incomeTargets.toArray(),
        this.db.settings.toArray(),
      ])

    return {
      transactions,
      categories,
      incomeSources,
      incomeTargets,
      settings,
    }
  }

  async saveLastBackupAt(timestamp: string): Promise<void> {
    await this.db.settings.put({
      key: 'lastBackupAt',
      value: timestamp,
      updatedAt: timestamp,
    })
  }

  async replaceAll(
    snapshot: BackupSnapshot,
    expectedTotals?: BackupTotals,
  ): Promise<BackupTotals> {
    const totals = await this.db.transaction(
      'rw',
      this.db.transactions,
      this.db.categories,
      this.db.incomeSources,
      this.db.incomeTargets,
      this.db.settings,
      async () => {
        await this.db.transactions.clear()
        await this.db.categories.clear()
        await this.db.incomeSources.clear()
        await this.db.incomeTargets.clear()
        await this.db.settings.clear()

        if (snapshot.transactions.length) {
          await this.db.transactions.bulkAdd(snapshot.transactions)
        }
        if (snapshot.categories.length) {
          await this.db.categories.bulkAdd(snapshot.categories)
        }
        if (snapshot.incomeSources.length) {
          await this.db.incomeSources.bulkAdd(snapshot.incomeSources)
        }
        if (snapshot.incomeTargets.length) {
          await this.db.incomeTargets.bulkAdd(snapshot.incomeTargets)
        }
        if (snapshot.settings.length) {
          await this.db.settings.bulkAdd(snapshot.settings)
        }

        const [transactions, categories, sources, targets, settings] =
          await Promise.all([
            this.db.transactions.toArray(),
            this.db.categories.toArray(),
            this.db.incomeSources.toArray(),
            this.db.incomeTargets.toArray(),
            this.db.settings.toArray(),
          ])

        if (
          transactions.length !== snapshot.transactions.length ||
          categories.length !== snapshot.categories.length ||
          sources.length !== snapshot.incomeSources.length ||
          targets.length !== snapshot.incomeTargets.length ||
          settings.length !== snapshot.settings.length
        ) {
          throw new Error('恢复后数据条数校验失败')
        }

        const totals = summarizeTransactions(transactions)
        if (
          expectedTotals &&
          (totals.transactionCount !== expectedTotals.transactionCount ||
            totals.amountTotal !== expectedTotals.amountTotal)
        ) {
          throw new Error('恢复后账单数据校验失败，请使用自动备份恢复')
        }

        return totals
      },
    )
    await this.db.settings.put({
      key: 'lastKnownTransactionCount',
      value: totals.transactionCount,
      updatedAt: new Date().toISOString(),
    })
    invalidateInsightCache()
    return totals
  }
}

export function summarizeTransactions(
  transactions: Transaction[],
): BackupTotals {
  const amountTotal = transactions.reduce(
    (total, transaction) => total + transaction.amount,
    0,
  )

  if (!Number.isSafeInteger(amountTotal)) {
    throw new Error('账单金额合计超出安全整数范围')
  }

  return {
    transactionCount: transactions.length,
    amountTotal,
  }
}
