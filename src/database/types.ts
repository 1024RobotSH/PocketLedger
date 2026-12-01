export type TransactionType = 'income' | 'expense'
export type IncomeTargetType = 'side' | 'total'
export type IncomeCategoryGroup = 'basic' | 'wechat' | 'zhihu' | 'other'

export interface Transaction {
  id: string
  type: TransactionType
  amount: number
  categoryId: string
  incomeSourceId?: string | null
  note: string
  transactionDate: string
  transactionTime?: string
  deletedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface Category {
  id: string
  name: string
  type: TransactionType
  sourceId?: string | null
  incomeGroup: IncomeCategoryGroup | null
  icon: string
  color: string
  sortOrder: number
  isDefault: boolean
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface IncomeSource {
  id: string
  name: string
  icon: string
  color: string
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface Setting {
  key: string
  value: unknown
  updatedAt: string
}

export interface IncomeTarget {
  month: string
  type: IncomeTargetType
  amount: number
  createdAt: string
  updatedAt: string
}

export interface BackupFile {
  app: 'Pocket Ledger'
  schemaVersion: number
  exportedAt: string
  transactions: Transaction[]
  categories: Category[]
  incomeSources: IncomeSource[]
  incomeTargets: IncomeTarget[]
  settings: Setting[]
}

export interface BackupTotals {
  transactionCount: number
  amountTotal: number
}

export interface RestoreSummary {
  before: BackupTotals
  after: BackupTotals
  autoBackup: BackupFile
}
