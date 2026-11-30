import type { PocketLedgerDatabase } from '../database/db'
import { SettingsRepository } from '../repositories/settingsRepository'

export interface BackupReminderState {
  visible: boolean
  reason: 'never-backed-up' | 'overdue' | undefined
}

export interface TransactionAnomalyState {
  visible: boolean
  previousCount: number
  currentCount: number
}

export const LAST_BACKUP_AT_KEY = 'lastBackupAt'
export const BACKUP_REMINDER_DISMISSED_AT_KEY = 'backupReminderDismissedAt'
export const FIRST_TRANSACTION_AT_KEY = 'firstTransactionAt'
export const LAST_KNOWN_TRANSACTION_COUNT_KEY = 'lastKnownTransactionCount'
export const ANOMALY_DISMISSED_AT_KEY = 'anomalyDismissedAt'

export async function getBackupReminderState(
  settings = new SettingsRepository(),
  now = new Date(),
): Promise<BackupReminderState> {
  const [lastBackupAt, dismissedAt, firstTransactionAt] = await Promise.all([
    settings.get(LAST_BACKUP_AT_KEY),
    settings.get(BACKUP_REMINDER_DISMISSED_AT_KEY),
    settings.get(FIRST_TRANSACTION_AT_KEY),
  ])

  if (typeof dismissedAt === 'string') {
    const elapsed = now.getTime() - new Date(dismissedAt).getTime()
    if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 7 * 24 * 60 * 60 * 1000) {
      return { visible: false, reason: undefined }
    }
  }

  if (typeof lastBackupAt === 'string') {
    const elapsed = now.getTime() - new Date(lastBackupAt).getTime()
    if (Number.isFinite(elapsed) && elapsed > 30 * 24 * 60 * 60 * 1000) {
      return { visible: true, reason: 'overdue' }
    }
    return { visible: false, reason: undefined }
  }

  if (typeof firstTransactionAt === 'string') {
    const elapsed = now.getTime() - new Date(firstTransactionAt).getTime()
    if (Number.isFinite(elapsed) && elapsed >= 7 * 24 * 60 * 60 * 1000) {
      return { visible: true, reason: 'never-backed-up' }
    }
  }

  return { visible: false, reason: undefined }
}

export async function dismissBackupReminder(
  settings = new SettingsRepository(),
  now = new Date(),
): Promise<void> {
  await settings.set(BACKUP_REMINDER_DISMISSED_AT_KEY, now.toISOString())
}

export async function checkTransactionAnomaly(
  db: PocketLedgerDatabase,
  now = new Date(),
): Promise<TransactionAnomalyState> {
  const settings = new SettingsRepository(db)
  const [storedCount, dismissedAt] = await Promise.all([
    settings.get(LAST_KNOWN_TRANSACTION_COUNT_KEY),
    settings.get(ANOMALY_DISMISSED_AT_KEY),
  ])
  const currentCount = await db.transactions.count()

  if (typeof dismissedAt === 'string') {
    const elapsed = now.getTime() - new Date(dismissedAt).getTime()
    if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 7 * 24 * 60 * 60 * 1000) {
      await settings.set(LAST_KNOWN_TRANSACTION_COUNT_KEY, currentCount)
      return { visible: false, previousCount: currentCount, currentCount }
    }
  }

  if (typeof storedCount === 'number' && Number.isSafeInteger(storedCount)) {
    const removed = storedCount - currentCount
    const reductionRate = storedCount > 0 ? removed / storedCount : 0
    if (removed >= 10 && reductionRate > 0.2) {
      return { visible: true, previousCount: storedCount, currentCount }
    }
  }

  await settings.set(LAST_KNOWN_TRANSACTION_COUNT_KEY, currentCount)
  return { visible: false, previousCount: currentCount, currentCount }
}

export async function dismissTransactionAnomaly(
  db: PocketLedgerDatabase,
  now = new Date(),
): Promise<void> {
  const settings = new SettingsRepository(db)
  const currentCount = await db.transactions.count()
  await Promise.all([
    settings.set(LAST_KNOWN_TRANSACTION_COUNT_KEY, currentCount),
    settings.set(ANOMALY_DISMISSED_AT_KEY, now.toISOString()),
  ])
}
