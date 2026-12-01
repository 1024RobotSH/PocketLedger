import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PocketLedgerDatabase } from '../../database/db'
import { initializeDatabase } from '../../database/initialize'
import { CategoryRepository } from '../categoryRepository'

describe('CategoryRepository', () => {
  let db: PocketLedgerDatabase
  let repository: CategoryRepository

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`categories-${crypto.randomUUID()}`)
    await db.open()
    await initializeDatabase(db)
    repository = new CategoryRepository(db)
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('lists income categories by channel applicability and management group order', async () => {
    const wechatCategories = await repository.listAvailableForIncomeSource('wechat')
    const regularCategories = await repository.listAvailableForIncomeSource(null)

    expect(wechatCategories.map(({ id }) => id)).toContain('income-salary')
    expect(wechatCategories.map(({ id }) => id)).toContain('wechat-traffic')
    expect(wechatCategories.map(({ id }) => id)).not.toContain('zhihu-zizhi')
    expect(wechatCategories.map(({ incomeGroup }) => incomeGroup)).toEqual([
      ...wechatCategories
        .map(({ incomeGroup }) => incomeGroup)
        .sort((left, right) => {
          const order = ['basic', 'wechat', 'zhihu', 'other']
          return order.indexOf(left ?? 'other') - order.indexOf(right ?? 'other')
        }),
    ])
    expect(regularCategories.every(({ sourceId }) => sourceId == null)).toBe(true)
    expect(regularCategories.map(({ id }) => id)).not.toContain('wechat-traffic')
  })
})
