import { database, type PocketLedgerDatabase } from './db'
import { InitializationRepository } from '../repositories/initializationRepository'

export async function initializeDatabase(
  db: PocketLedgerDatabase = database,
): Promise<void> {
  await new InitializationRepository(db).initialize()
}
