import { database, type PocketLedgerDatabase } from '../database/db'
import type { IncomeTarget, IncomeTargetType } from '../database/types'

export class IncomeTargetRepository {
  private readonly db: PocketLedgerDatabase

  constructor(db: PocketLedgerDatabase = database) {
    this.db = db
  }

  async getForMonth(
    month: string,
    type: IncomeTargetType,
  ): Promise<IncomeTarget | undefined> {
    validateMonth(month)
    const targets = await this.db.incomeTargets
      .where('type')
      .equals(type)
      .toArray()

    return targets
      .filter((target) => target.month <= month)
      .sort((left, right) => right.month.localeCompare(left.month))[0]
  }

  async list(type?: IncomeTargetType): Promise<IncomeTarget[]> {
    const targets = type
      ? await this.db.incomeTargets.where('type').equals(type).toArray()
      : await this.db.incomeTargets.toArray()

    return targets.sort(
      (left, right) =>
        right.month.localeCompare(left.month) || left.type.localeCompare(right.type),
    )
  }

  async save(target: IncomeTarget): Promise<void> {
    validateMonth(target.month)
    if (target.amount <= 0 || !Number.isSafeInteger(target.amount)) {
      throw new Error('目标金额必须为大于 0 的整数分')
    }
    if (target.type !== 'side' && target.type !== 'total') {
      throw new Error('目标类型无效')
    }

    await this.db.incomeTargets.put(target)
  }

  async remove(month: string, type: IncomeTargetType): Promise<void> {
    await this.db.incomeTargets.delete([month, type])
  }
}

function validateMonth(month: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error('目标月份必须为 YYYY-MM 格式')
  }
}
