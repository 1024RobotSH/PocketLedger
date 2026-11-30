import { database, type PocketLedgerDatabase } from '../database/db'
import type { Setting, Transaction, TransactionType } from '../database/types'
import { invalidateInsightCache } from '../utils/insightCache'

export class TransactionValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TransactionValidationError'
  }
}

export class TransactionRepository {
  private readonly db: PocketLedgerDatabase

  constructor(db: PocketLedgerDatabase = database) {
    this.db = db
  }

  async add(transaction: Transaction, settings: Setting[] = []): Promise<void> {
    await this.db.transaction(
      'rw',
      this.db.transactions,
      this.db.categories,
      this.db.incomeSources,
      this.db.settings,
      async () => {
        await this.validateRelations(transaction)
        await this.db.transactions.add(transaction)
        if (!(await this.db.settings.get('firstTransactionAt'))) {
          await this.db.settings.put({
            key: 'firstTransactionAt',
            value: transaction.createdAt,
            updatedAt: transaction.createdAt,
          })
        }
        if (settings.length > 0) {
          await this.db.settings.bulkPut(settings)
        }
      },
    )
    invalidateInsightCache()
  }

  async update(transaction: Transaction): Promise<void> {
    await this.db.transaction(
      'rw',
      this.db.transactions,
      this.db.categories,
      this.db.incomeSources,
      async () => {
        const existing = await this.db.transactions.get(transaction.id)
        if (!existing) throw new TransactionValidationError('账单不存在')
        await this.validateRelations(transaction, existing)
        await this.db.transactions.put(transaction)
      },
    )
    invalidateInsightCache()
  }

  async getById(id: string): Promise<Transaction | undefined> {
    const transaction = await this.db.transactions.get(id)
    return transaction && transaction.deletedAt == null
      ? transaction
      : undefined
  }

  async getIncludingDeleted(id: string): Promise<Transaction | undefined> {
    return this.db.transactions.get(id)
  }

  async listActive(): Promise<Transaction[]> {
    const transactions = await this.db.transactions.toArray()
    return transactions
      .filter((transaction) => transaction.deletedAt == null)
      .sort(
        (left, right) =>
          right.transactionDate.localeCompare(left.transactionDate) ||
          (right.transactionTime ?? '').localeCompare(left.transactionTime ?? '') ||
          right.createdAt.localeCompare(left.createdAt),
      )
  }

  async listDeleted(): Promise<Transaction[]> {
    const transactions = await this.db.transactions.toArray()
    return transactions
      .filter((transaction) => transaction.deletedAt != null)
      .sort((left, right) =>
        (right.deletedAt ?? '').localeCompare(left.deletedAt ?? ''),
      )
  }

  async listByDateRange(
    startDate: string,
    endDate: string,
    type?: TransactionType,
  ): Promise<Transaction[]> {
    if (startDate > endDate) {
      throw new RangeError('开始日期不能晚于结束日期')
    }

    const transactions = await this.db.transactions
      .where('transactionDate')
      .between(startDate, endDate, true, true)
      .toArray()

    return transactions
      .filter(
        (transaction) =>
          transaction.deletedAt == null &&
          (type === undefined || transaction.type === type),
      )
      .sort(
        (left, right) =>
          right.transactionDate.localeCompare(left.transactionDate) ||
          (right.transactionTime ?? '').localeCompare(left.transactionTime ?? ''),
      )
  }

  async softDelete(id: string): Promise<void> {
    const transaction = await this.db.transactions.get(id)
    if (!transaction || transaction.deletedAt != null) return

    await this.db.transactions.put({
      ...transaction,
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    invalidateInsightCache()
  }

  async restore(id: string): Promise<void> {
    const transaction = await this.db.transactions.get(id)
    if (!transaction || transaction.deletedAt == null) return

    await this.db.transactions.put({
      ...transaction,
      deletedAt: null,
      updatedAt: new Date().toISOString(),
    })
    invalidateInsightCache()
  }

  async permanentlyDelete(id: string): Promise<void> {
    await this.db.transaction('rw', this.db.transactions, async () => {
      const transaction = await this.db.transactions.get(id)
      if (!transaction) return
      if (transaction.deletedAt == null) {
        throw new TransactionValidationError(
          '只能彻底删除回收站中的账单',
        )
      }
      await this.db.transactions.delete(id)
    })
    invalidateInsightCache()
  }

  private async validateRelations(
    transaction: Transaction,
    previous?: Transaction,
  ): Promise<void> {
    if (!transaction.id.trim()) {
      throw new TransactionValidationError('账单 ID 不能为空')
    }
    if (transaction.type !== 'income' && transaction.type !== 'expense') {
      throw new TransactionValidationError('账单类型无效')
    }
    if (!Number.isSafeInteger(transaction.amount) || transaction.amount <= 0) {
      throw new TransactionValidationError('金额必须为大于 0 的整数分')
    }
    if (!isValidLocalDate(transaction.transactionDate)) {
      throw new TransactionValidationError('交易日期必须为有效的 YYYY-MM-DD 日期')
    }
    if (
      transaction.transactionTime !== undefined &&
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(transaction.transactionTime)
    ) {
      throw new TransactionValidationError('交易时间必须为 HH:mm 格式')
    }
    if (typeof transaction.note !== 'string') {
      throw new TransactionValidationError('备注必须为文本')
    }

    const category = await this.db.categories.get(transaction.categoryId)
    if (!category || category.type !== transaction.type) {
      throw new TransactionValidationError('账单分类与收支类型不匹配')
    }
    if (!category.isActive && previous?.categoryId !== category.id) {
      throw new TransactionValidationError('停用分类不能用于新账单')
    }

    const sourceId = transaction.incomeSourceId ?? null
    if (transaction.type === 'expense' && sourceId !== null) {
      throw new TransactionValidationError('支出账单不能指定收入渠道')
    }
    if (transaction.type === 'expense' && category.sourceId != null) {
      throw new TransactionValidationError('支出账单不能使用渠道专属分类')
    }
    if (transaction.type === 'income') {
      if (sourceId !== null) {
        const source = await this.db.incomeSources.get(sourceId)
        if (!source) throw new TransactionValidationError('收入渠道不存在')
        if (!source.isActive && previous?.incomeSourceId !== sourceId) {
          throw new TransactionValidationError('停用收入渠道不能用于新账单')
        }
      }
      if (category.sourceId != null && category.sourceId !== sourceId) {
        throw new TransactionValidationError('收入渠道与渠道专属分类不匹配')
      }
    }
  }
}

function isValidLocalDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][month - 1]

  return daysInMonth !== undefined && day >= 1 && day <= daysInMonth
}
