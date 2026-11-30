import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PocketLedgerDatabase } from '../../database/db'
import { initializeDatabase } from '../../database/initialize'
import { SettingsRepository } from '../../repositories/settingsRepository'
import {
  ANOMALY_DISMISSED_AT_KEY,
  FIRST_TRANSACTION_AT_KEY,
  LAST_KNOWN_TRANSACTION_COUNT_KEY,
  checkTransactionAnomaly,
  dismissBackupReminder,
  dismissTransactionAnomaly,
  getBackupReminderState,
} from '../reliabilityService'
import type { Transaction } from '../../database/types'

describe('reliabilityService', () => {
  let db: PocketLedgerDatabase

  beforeEach(async () => {
    db = new PocketLedgerDatabase(`reliability-${crypto.randomUUID()}`)
    await db.open()
    await initializeDatabase(db)
  })

  afterEach(async () => {
    db.close()
    await db.delete()
  })

  it('shows the first-backup reminder only seven days after the first transaction', async () => {
    const settings = new SettingsRepository(db)
    const now = new Date('2026-12-07T12:00:00.000Z')

    expect(await getBackupReminderState(settings, now)).toEqual({
      visible: false,
      reason: undefined,
    })

    await settings.set(FIRST_TRANSACTION_AT_KEY, '2026-11-30T12:00:00.000Z')
    expect(await getBackupReminderState(settings, now)).toEqual({
      visible: true,
      reason: 'never-backed-up',
    })
  })

  it('keeps backup reminders dismissed for seven days', async () => {
    const settings = new SettingsRepository(db)
    await settings.set(FIRST_TRANSACTION_AT_KEY, '2026-11-01T12:00:00.000Z')
    await dismissBackupReminder(
      settings,
      new Date('2026-12-01T12:00:00.000Z'),
    )

    expect(
      await getBackupReminderState(
        settings,
        new Date('2026-12-07T11:59:59.000Z'),
      ),
    ).toEqual({ visible: false, reason: undefined })

    expect(
      await getBackupReminderState(
        settings,
        new Date('2026-12-08T12:00:00.000Z'),
      ),
    ).toEqual({ visible: true, reason: 'never-backed-up' })
  })

  it('detects abnormal transaction loss only above both thresholds', async () => {
    const settings = new SettingsRepository(db)
    await settings.set(LAST_KNOWN_TRANSACTION_COUNT_KEY, 50)
    await db.transactions.bulkAdd(Array.from({ length: 39 }, (_, index) =>
      createTransaction(`tx-${index}`),
    ))

    expect(await checkTransactionAnomaly(db)).toMatchObject({
      visible: true,
      previousCount: 50,
      currentCount: 39,
    })

    await settings.set(LAST_KNOWN_TRANSACTION_COUNT_KEY, 50)
    await db.transactions.clear()
    await db.transactions.bulkAdd(Array.from({ length: 45 }, (_, index) =>
      createTransaction(`small-${index}`),
    ))
    expect(await checkTransactionAnomaly(db)).toMatchObject({
      visible: false,
      previousCount: 45,
      currentCount: 45,
    })
  })

  it('suppresses anomaly prompts for seven days after ignoring', async () => {
    const settings = new SettingsRepository(db)
    await settings.set(LAST_KNOWN_TRANSACTION_COUNT_KEY, 50)
    await db.transactions.bulkAdd(Array.from({ length: 35 }, (_, index) =>
      createTransaction(`ignored-${index}`),
    ))

    await dismissTransactionAnomaly(
      db,
      new Date('2026-12-01T12:00:00.000Z'),
    )

    expect((await settings.get(ANOMALY_DISMISSED_AT_KEY))).toBe(
      '2026-12-01T12:00:00.000Z',
    )
  })
})

function createTransaction(id: string): Transaction {
  const timestamp = '2026-11-30T12:00:00.000Z'
  return {
    id,
    type: 'expense',
    amount: 100,
    categoryId: 'expense-food',
    incomeSourceId: null,
    note: '',
    transactionDate: '2026-11-30',
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}
