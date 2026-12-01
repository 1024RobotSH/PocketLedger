import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PocketLedgerDatabase } from '../../database/db'
import { initializeDatabase } from '../../database/initialize'
import { BackupRepository } from '../../repositories/backupRepository'
import { TransactionRepository } from '../../repositories/transactionRepository'
import {
  BackupFormatError,
  createBackup,
  createCsvText,
  parseBackup,
  restoreBackup,
} from '../backupService'
import type { Transaction } from '../../database/types'

describe('backupService', () => {
  let db: PocketLedgerDatabase

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`backup-${crypto.randomUUID()}`)
    await db.open()
    await initializeDatabase(db)
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('exports soft-deleted transactions and records the last successful backup', async () => {
    const transaction = createTransaction()
    const transactions = new TransactionRepository(db)
    await transactions.add(transaction)
    await transactions.softDelete(transaction.id)

    const { backup, json } = await createBackup(new BackupRepository(db), {
      recordBackupAt: true,
    })

    expect(JSON.parse(json)).toMatchObject({ app: 'Pocket Ledger', schemaVersion: 5 })
    expect(backup.transactions).toHaveLength(1)
    expect(backup.transactions[0].deletedAt).toBeTruthy()
    expect((await db.settings.get('lastBackupAt'))?.value).toBe(backup.exportedAt)
  })

  it('requires a successful automatic backup before replacing all data', async () => {
    const incoming = createTransaction({
      id: 'incoming',
      amount: 9900,
      categoryId: 'income-salary',
      type: 'income',
    })
    const sourceDb = new PocketLedgerDatabase(`restore-source-${crypto.randomUUID()}`)
    await sourceDb.open()
    await initializeDatabase(sourceDb)
    await new TransactionRepository(sourceDb).add(incoming)
    const { json: backupJson } = await createBackup(
      new BackupRepository(sourceDb),
      { recordBackupAt: false },
    )

    const old = createTransaction({ id: 'old', amount: 100 })
    await new TransactionRepository(db).add(old)
    const exportBeforeRestore = vi.fn(
      async (_json: string, _filename: string) => undefined,
    )
    const result = await restoreBackup(
      backupJson,
      exportBeforeRestore,
      new BackupRepository(db),
    )

    expect(exportBeforeRestore).toHaveBeenCalledOnce()
    expect(JSON.parse(exportBeforeRestore.mock.calls[0][0])).toMatchObject({
      transactions: [expect.objectContaining({ id: 'old' })],
    })
    expect(exportBeforeRestore.mock.calls[0][1]).toMatch(
      /^pocket-ledger-auto-backup-\d{8}-\d{6}\.json$/,
    )
    expect(result.before).toEqual({ transactionCount: 1, amountTotal: 100 })
    expect(result.after).toEqual({ transactionCount: 1, amountTotal: 9900 })
    expect(await db.transactions.get('old')).toBeUndefined()
    expect(await db.transactions.get('incoming')).toMatchObject({
      amount: 9900,
      type: 'income',
    })

    sourceDb.close()
    await sourceDb.delete()
  })

  it('does not replace data when mandatory automatic backup export fails', async () => {
    const transaction = createTransaction()
    await new TransactionRepository(db).add(transaction)
    const { json } = await createBackup(
      new BackupRepository(db),
      { recordBackupAt: false },
    )

    await expect(
      restoreBackup(
        json,
        async () => {
          throw new Error('disk full')
        },
        new BackupRepository(db),
      ),
    ).rejects.toThrow('disk full')
    expect(await db.transactions.get(transaction.id)).toBeDefined()
  })

  it('rejects invalid relations and future schema versions', () => {
    const base = {
      app: 'Pocket Ledger',
      schemaVersion: 6,
      exportedAt: new Date().toISOString(),
      transactions: [],
      categories: [],
      incomeSources: [],
      incomeTargets: [],
      settings: [],
    }

    expect(() => parseBackup(base)).toThrow('来自更新版本')
    expect(() =>
      parseBackup({
        ...base,
        schemaVersion: 5,
        transactions: [createTransaction({ categoryId: 'missing-category' })],
      }),
    ).toThrow('分类不存在')
    expect(() => parseBackup('{')).toThrow(BackupFormatError)
  })

  it('migrates supported version-zero backups', async () => {
    const { backup } = await createBackup(
      new BackupRepository(db),
      { recordBackupAt: false },
    )
    const legacy = {
      ...backup,
      schemaVersion: 0,
      categories: backup.categories.map((category) => {
        const legacyCategory: Record<string, unknown> = { ...category }
        delete legacyCategory.isActive
        delete legacyCategory.isDefault
        return legacyCategory
      }),
      transactions: [],
      incomeTargets: undefined,
      settings: undefined,
    }

    const migrated = parseBackup(legacy)
    expect(migrated.schemaVersion).toBe(5)
    expect(migrated.incomeTargets).toEqual([])
    expect(migrated.settings).toEqual([])
    expect(migrated.categories[0]).toMatchObject({
      isActive: true,
      isDefault: false,
    })
  })

  it('migrates version-one categories into groups and preserves their ids', async () => {
    const { backup } = await createBackup(
      new BackupRepository(db),
      { recordBackupAt: false },
    )
    const legacy = {
      ...backup,
      schemaVersion: 1,
      categories: backup.categories.map((category) => {
        const legacyCategory: Record<string, unknown> = { ...category }
        delete legacyCategory.incomeGroup
        if (category.id === 'wechat-traffic') {
          legacyCategory.name = '平台流量收益'
        }
        return legacyCategory
      }),
    }

    const migrated = parseBackup(legacy)
    expect(migrated.categories.find(({ id }) => id === 'wechat-traffic'))
      .toMatchObject({
        id: 'wechat-traffic',
        name: '流量主',
        incomeGroup: 'wechat',
      })
    expect(migrated.categories.find(({ id }) => id === 'income-rent'))
      .toMatchObject({ incomeGroup: 'basic' })
    expect(migrated.categories.find(({ id }) => id === 'zhihu-appreciation'))
      .toMatchObject({ incomeGroup: 'zhihu', sourceId: 'zhihu' })
    expect(migrated.incomeSources.find(({ id }) => id === 'other')).toBeDefined()
  })

  it('renames and reorders the former other expense category in version-three backups', async () => {
    const { backup } = await createBackup(
      new BackupRepository(db),
      { recordBackupAt: false },
    )
    const legacy = {
      ...backup,
      schemaVersion: 3,
      categories: backup.categories.map((category) =>
        category.id === 'expense-other'
          ? { ...category, name: '其他', icon: '✨', sortOrder: 11 }
          : category,
      ),
    }

    const migrated = parseBackup(legacy)
    const expenses = migrated.categories
      .filter(({ type }) => type === 'expense')
      .sort((left, right) => left.sortOrder - right.sortOrder)

    expect(expenses[4]).toMatchObject({
      id: 'expense-other',
      name: '培训',
      icon: '🏫',
    })
  })

  it('renames the expense category in version-four backups', async () => {
    const { backup } = await createBackup(
      new BackupRepository(db),
      { recordBackupAt: false },
    )
    const legacy = {
      ...backup,
      schemaVersion: 4,
      categories: backup.categories.map((category) =>
        category.id === 'expense-other'
          ? { ...category, name: '培训机构' }
          : category,
      ),
    }

    const migrated = parseBackup(legacy)
    expect(migrated.categories.find(({ id }) => id === 'expense-other'))
      .toMatchObject({ name: '培训' })
  })

  it('removes obsolete other-income defaults but retains linked history as inactive', async () => {
    const { backup } = await createBackup(
      new BackupRepository(db),
      { recordBackupAt: false },
    )
    const timestamp = new Date().toISOString()
    const obsoleteCategories = [
      ['income-part-time', '兼职', null],
      ['income-other', '其他收入', null],
      ['wechat-other', '其他', 'wechat'],
      ['zhihu-platform-other', '平台其他收益', 'zhihu'],
      ['zhihu-other', '其他', 'zhihu'],
    ].map(([id, name, sourceId], sortOrder) => ({
      id,
      name,
      type: 'income',
      sourceId,
      incomeGroup: 'other',
      icon: '✨',
      color: '#16A34A',
      sortOrder,
      isDefault: true,
      isActive: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    }))
    const legacyBill = createTransaction({
      id: 'legacy-other-income',
      type: 'income',
      categoryId: 'wechat-other',
      incomeSourceId: 'wechat',
    })
    const migrated = parseBackup({
      ...backup,
      schemaVersion: 2,
      categories: [...backup.categories, ...obsoleteCategories],
      transactions: [legacyBill],
    })

    expect(
      migrated.categories.some(({ id }) => id === 'income-part-time'),
    ).toBe(false)
    expect(migrated.categories.find(({ id }) => id === 'wechat-other'))
      .toMatchObject({ isActive: false })
    expect(migrated.transactions).toContainEqual(legacyBill)
  })

  it('rolls back all table replacements if a database write fails', async () => {
    const existing = createTransaction()
    await new TransactionRepository(db).add(existing)
    const { json } = await createBackup(
      new BackupRepository(db),
      { recordBackupAt: false },
    )
    const addSpy = vi
      .spyOn(db.transactions, 'bulkAdd')
      .mockRejectedValue(new Error('quota exceeded'))

    await expect(
      restoreBackup(
        json,
        async () => undefined,
        new BackupRepository(db),
      ),
    ).rejects.toThrow('quota exceeded')
    addSpy.mockRestore()

    expect(await db.transactions.get(existing.id)).toBeDefined()
    expect(await db.categories.count()).toBeGreaterThan(0)
  })

  it('exports active transactions as UTF-8 BOM CSV and excludes deleted rows', () => {
    const active = createTransaction({
      id: 'active',
      amount: 3500,
      note: '午餐,"外卖"\n第二行',
    })
    const deleted = createTransaction({
      id: 'deleted',
      deletedAt: new Date().toISOString(),
    })
    const csv = createCsvText({
      transactions: [deleted, active],
      categories: [
        {
          id: 'expense-food',
          name: '餐饮',
          type: 'expense',
          sourceId: null,
          incomeGroup: null,
          icon: '🍜',
          color: '#DC2626',
          sortOrder: 0,
          isDefault: true,
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      incomeSources: [],
    })

    expect(csv.startsWith('\ufeff')).toBe(true)
    expect(csv).toContain('日期,时间,收支类型,金额,分类,收入渠道,备注')
    expect(csv).toContain('2026-11-30,,支出,35.00,餐饮,,')
    expect(csv).toContain('"午餐,""外卖""\n第二行"')
    expect(csv).not.toContain('deleted')
  })
})

function createTransaction(
  overrides: Partial<Transaction> = {},
): Transaction {
  const timestamp = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    type: 'expense',
    amount: 2500,
    categoryId: 'expense-food',
    incomeSourceId: null,
    note: '午餐',
    transactionDate: '2026-11-30',
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  }
}
