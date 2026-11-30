import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PocketLedgerDatabase } from '../db'
import { initializeDatabase } from '../initialize'

describe('database initialization', () => {
  let db: PocketLedgerDatabase

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`initialization-${crypto.randomUUID()}`)
    await db.open()
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('seeds default data once and writes the initialized marker', async () => {
    await initializeDatabase(db)
    const categoryCount = await db.categories.count()
    const sourceCount = await db.incomeSources.count()

    await initializeDatabase(db)

    expect(await db.categories.count()).toBe(categoryCount)
    expect(await db.incomeSources.count()).toBe(sourceCount)
    expect((await db.settings.get('initialized'))?.value).toBe(true)
    expect((await db.settings.get('showEmoji'))?.value).toBe(true)
    expect(await db.categories.get('wechat-traffic')).toMatchObject({
      type: 'income',
      sourceId: 'wechat',
      name: '平台流量收益',
    })
  })

  it('repairs missing defaults without replacing an existing category', async () => {
    await db.categories.put({
      id: 'expense-food',
      name: '我改过的餐饮',
      type: 'expense',
      sourceId: null,
      icon: '🍜',
      color: '#DC2626',
      sortOrder: 0,
      isDefault: true,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })

    await initializeDatabase(db)

    expect((await db.categories.get('expense-food'))?.name).toBe('我改过的餐饮')
    expect(await db.categories.get('expense-other')).toBeDefined()
  })
})
