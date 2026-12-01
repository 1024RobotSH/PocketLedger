import { DATABASE_SCHEMA_VERSION } from '../database/db'
import type {
  BackupFile,
  Category,
  IncomeCategoryGroup,
  IncomeSource,
  IncomeTarget,
  RestoreSummary,
  Setting,
  Transaction,
  TransactionType,
} from '../database/types'
import {
  BackupRepository,
  summarizeTransactions,
} from '../repositories/backupRepository'
import {
  LEGACY_OTHER_INCOME_CATEGORY_IDS,
  migrateLegacyIncomeCategory,
  NEW_DEFAULT_INCOME_CATEGORIES,
} from '../database/seedData'

const APP_NAME = 'Pocket Ledger'

export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupFormatError'
  }
}

export async function createBackup(
  repository = new BackupRepository(),
  options: { recordBackupAt?: boolean } = {},
): Promise<{ backup: BackupFile; json: string }> {
  const exportedAt = new Date().toISOString()
  const snapshot = await repository.getSnapshot()
  const backup = validateBackup({
    app: APP_NAME,
    schemaVersion: DATABASE_SCHEMA_VERSION,
    exportedAt,
    ...snapshot,
  })

  if (options.recordBackupAt === true) {
    upsertLastBackupSetting(backup.settings, exportedAt)
  }

  const json = serializeBackup(backup)

  if (options.recordBackupAt === true) {
    await repository.saveLastBackupAt(exportedAt)
  }

  return { backup, json }
}

export function parseBackup(input: string | unknown): BackupFile {
  let value: unknown = input
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input) as unknown
    } catch {
      throw new BackupFormatError('无法读取备份文件，请确认文件为有效 JSON')
    }
  }

  const envelope = asRecord(value, '备份文件格式无效')
  if (envelope.app !== APP_NAME) {
    throw new BackupFormatError('无法识别的备份文件格式')
  }
  if (
    typeof envelope.schemaVersion !== 'number' ||
    !Number.isInteger(envelope.schemaVersion) ||
    envelope.schemaVersion < 0
  ) {
    throw new BackupFormatError('备份文件缺少有效的数据版本')
  }
  if (envelope.schemaVersion > DATABASE_SCHEMA_VERSION) {
    throw new BackupFormatError(
      '备份文件来自更新版本的简账，请升级应用后再试',
    )
  }

  const migrated =
    envelope.schemaVersion < DATABASE_SCHEMA_VERSION
      ? migrateBackup(envelope)
      : envelope

  return validateBackup(migrated)
}

export async function restoreBackup(
  input: string | unknown,
  exportBeforeRestore: (
    json: string,
    filename: string,
  ) => Promise<void>,
  repository = new BackupRepository(),
): Promise<RestoreSummary> {
  const backup = parseBackup(input)
  const { backup: autoBackup, json } = await createBackup(repository, {
    recordBackupAt: false,
  })

  await exportBeforeRestore(json, getAutoBackupFilename())

  const before = summarizeTransactions(autoBackup.transactions)
  const expectedAfter = summarizeTransactions(backup.transactions)
  const after = await repository.replaceAll(backup, expectedAfter)

  return { before, after, autoBackup }
}

export async function downloadBackupFile(
  repository = new BackupRepository(),
): Promise<void> {
  const { backup, json } = await createBackup(repository)
  await downloadBackupText(json, getBackupFilename())
  await repository.saveLastBackupAt(backup.exportedAt)
}

export function getBackupFilename(date = new Date()): string {
  return `pocket-ledger-backup-${formatLocalDate(date)}.json`
}

export function getAutoBackupFilename(date = new Date()): string {
  const time = [
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
  ]
    .map((part) => String(part).padStart(2, '0'))
    .join('')
  return `pocket-ledger-auto-backup-${formatLocalDate(date)}-${time}.json`
}

export async function downloadBackupText(
  json: string,
  filename: string,
  mimeType = 'application/json;charset=utf-8',
): Promise<void> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    throw new Error('当前环境不支持下载备份文件')
  }

  const blob = new Blob([json], { type: mimeType })
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.append(anchor)

  try {
    anchor.click()
  } finally {
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  }
}

export function createCsvText(
  snapshot: {
    transactions: Transaction[]
    categories: Category[]
    incomeSources: IncomeSource[]
  },
): string {
  const categoriesById = new Map(
    snapshot.categories.map((category) => [category.id, category]),
  )
  const sourcesById = new Map(
    snapshot.incomeSources.map((source) => [source.id, source]),
  )
  const rows: string[][] = [
    ['日期', '时间', '收支类型', '金额', '分类', '收入渠道', '备注'],
  ]

  for (const transaction of snapshot.transactions
    .filter((item) => item.deletedAt == null)
    .sort((left, right) =>
      right.transactionDate.localeCompare(left.transactionDate) ||
      (right.transactionTime ?? '').localeCompare(left.transactionTime ?? '') ||
      right.createdAt.localeCompare(left.createdAt),
    )) {
    const category = categoriesById.get(transaction.categoryId)
    if (!category) {
      throw new Error(`账单 ${transaction.id} 关联的分类不存在`)
    }
    const source =
      transaction.incomeSourceId == null
        ? ''
        : sourcesById.get(transaction.incomeSourceId)?.name
    if (transaction.incomeSourceId != null && source === undefined) {
      throw new Error(`账单 ${transaction.id} 关联的收入渠道不存在`)
    }

    rows.push([
      transaction.transactionDate,
      transaction.transactionTime ?? '',
      transaction.type === 'income' ? '收入' : '支出',
      formatCsvAmount(transaction.amount),
      category.name,
      source ?? '',
      transaction.note,
    ])
  }

  return `\ufeff${rows.map((row) => row.map(csvEscape).join(',')).join('\r\n')}\r\n`
}

export async function downloadCsvFile(
  repository = new BackupRepository(),
  date = new Date(),
): Promise<void> {
  const snapshot = await repository.getSnapshot()
  await downloadBackupText(
    createCsvText(snapshot),
    `pocket-ledger-transactions-${formatLocalDate(date)}.csv`,
    'text/csv;charset=utf-8',
  )
}

function formatCsvAmount(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error('账单金额无效')
  }
  return `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, '0')}`
}

function csvEscape(value: string): string {
  if (!/[",\r\n]/.test(value)) return value
  return `"${value.replace(/"/g, '""')}"`
}

function migrateBackup(backup: Record<string, unknown>): Record<string, unknown> {
  let current = backup

  if (current.schemaVersion === 0) {
    current = migrateV0ToV1(current)
  }
  if (current.schemaVersion === 1) {
    current = migrateV1ToV2(current)
  }
  if (current.schemaVersion === 2) {
    current = migrateV2ToV3(current)
  }
  if (current.schemaVersion === 3) {
    current = migrateV3ToV4(current)
  }
  if (current.schemaVersion === 4) {
    current = migrateV4ToV5(current)
  }

  return current
}

function migrateV4ToV5(
  legacy: Record<string, unknown>,
): Record<string, unknown> {
  const categories = asArray(legacy.categories, '旧版备份缺少分类数据').map(
    (value) => {
      const category = asRecord(value, '旧版分类数据无效')
      if (category.id !== 'expense-other') return category
      return {
        ...category,
        name: '培训',
        updatedAt: new Date().toISOString(),
      }
    },
  )

  return {
    ...legacy,
    schemaVersion: DATABASE_SCHEMA_VERSION,
    categories,
  }
}

function migrateV3ToV4(
  legacy: Record<string, unknown>,
): Record<string, unknown> {
  const categories = asArray(legacy.categories, '旧版备份缺少分类数据').map(
    (value) => asRecord(value, '旧版分类数据无效'),
  )
  const expenseCategories = categories
    .filter((category) => category.type === 'expense')
    .sort(
      (left, right) =>
        parseNonNegativeInteger(left.sortOrder, '分类排序无效') -
          parseNonNegativeInteger(right.sortOrder, '分类排序无效') ||
        asString(left.name, '分类名称无效').localeCompare(
          asString(right.name, '分类名称无效'),
        ) ||
        asNonEmptyString(left.id, '分类 ID 无效').localeCompare(
          asNonEmptyString(right.id, '分类 ID 无效'),
        ),
    )
  const targetIndex = expenseCategories.findIndex(
    (category) => category.id === 'expense-other',
  )
  if (targetIndex >= 0) {
    const [target] = expenseCategories.splice(targetIndex, 1)
    expenseCategories.splice(Math.min(4, expenseCategories.length), 0, target)
    const now = new Date().toISOString()
    expenseCategories.forEach((category, sortOrder) => {
      category.sortOrder = sortOrder
      if (category.id === 'expense-other') {
        category.name = '培训机构'
        category.icon = '🏫'
      }
      category.updatedAt = now
    })
  }

  return {
    ...legacy,
    schemaVersion: 4,
    categories,
  }
}

function migrateV2ToV3(
  legacy: Record<string, unknown>,
): Record<string, unknown> {
  const categories = asArray(legacy.categories, '旧版备份缺少分类数据')
  const transactions = asArray(legacy.transactions, '旧版备份缺少账单数据')
  const categoryIdsWithTransactions = new Set(
    transactions.map((value) => {
      const transaction = asRecord(value, '旧版账单数据无效')
      return asNonEmptyString(transaction.categoryId, '账单分类 ID 无效')
    }),
  )
  const removedIds = new Set<string>(LEGACY_OTHER_INCOME_CATEGORY_IDS)
  const now = new Date().toISOString()
  const migratedCategories = categories.flatMap((value) => {
    const category = asRecord(value, '旧版分类数据无效')
    const id = asNonEmptyString(category.id, '分类 ID 无效')
    if (!removedIds.has(id)) return [category]
    if (!categoryIdsWithTransactions.has(id)) return []
    return [{ ...category, isActive: false, updatedAt: now }]
  })

  return {
    ...legacy,
    schemaVersion: 3,
    categories: migratedCategories,
  }
}

function migrateV1ToV2(
  legacy: Record<string, unknown>,
): Record<string, unknown> {
  const now = new Date().toISOString()
  const categories: Array<Record<string, unknown>> = asArray(
    legacy.categories,
    '旧版备份缺少分类数据',
  ).map((value): Record<string, unknown> => {
    const category = asRecord(value, '旧版分类数据无效')
    const metadata = migrateLegacyIncomeCategory({
      id: asNonEmptyString(category.id, '分类 ID 无效'),
      name: asNonEmptyString(category.name, '分类名称不能为空'),
      type: parseTransactionType(category.type),
      sourceId:
        category.sourceId == null
          ? null
          : asNonEmptyString(category.sourceId, '分类收入渠道 ID 无效'),
    })
    return { ...category, ...metadata }
  })
  const existingIds = new Set(
    categories.map((category) => asNonEmptyString(category.id, '分类 ID 无效')),
  )
  for (const category of NEW_DEFAULT_INCOME_CATEGORIES) {
    if (existingIds.has(category.id)) continue
    categories.push({
      ...category,
      createdAt: now,
      updatedAt: now,
    })
  }

  return {
    ...legacy,
    schemaVersion: 2,
    categories,
  }
}

function migrateV0ToV1(
  legacy: Record<string, unknown>,
): Record<string, unknown> {
  const categories = asArray(legacy.categories, '旧版备份缺少分类数据').map(
    (value) => {
      const category = asRecord(value, '旧版分类数据无效')
      return {
        ...category,
        sourceId: category.sourceId ?? null,
        isDefault: category.isDefault ?? false,
        isActive: category.isActive ?? true,
      }
    },
  )

  const transactions = asArray(
    legacy.transactions,
    '旧版备份缺少账单数据',
  ).map((value) => {
    const transaction = asRecord(value, '旧版账单数据无效')
    return {
      ...transaction,
      incomeSourceId: transaction.incomeSourceId ?? null,
      note: transaction.note ?? '',
      deletedAt: transaction.deletedAt ?? null,
    }
  })

  const incomeSources = asArray(
    legacy.incomeSources,
    '旧版备份缺少收入渠道数据',
  ).map((value) => {
    const source = asRecord(value, '旧版收入渠道数据无效')
    return { ...source, isActive: source.isActive ?? true }
  })

  return {
    ...legacy,
    schemaVersion: 1,
    incomeTargets: legacy.incomeTargets ?? [],
    settings: legacy.settings ?? [],
    transactions,
    categories,
    incomeSources,
  }
}

function validateBackup(value: unknown): BackupFile {
  const envelope = asRecord(value, '备份文件格式无效')
  if (envelope.app !== APP_NAME) {
    throw new BackupFormatError('无法识别的备份文件格式')
  }
  if (envelope.schemaVersion !== DATABASE_SCHEMA_VERSION) {
    throw new BackupFormatError('备份文件数据版本不受支持')
  }
  if (!isTimestamp(envelope.exportedAt)) {
    throw new BackupFormatError('备份文件导出时间无效')
  }

  const transactions = asArray(envelope.transactions, '账单数据格式无效').map(
    parseTransaction,
  )
  const categories = asArray(envelope.categories, '分类数据格式无效').map(
    parseCategory,
  )
  const incomeSources = asArray(
    envelope.incomeSources,
    '收入渠道数据格式无效',
  ).map(parseIncomeSource)
  const incomeTargets = asArray(
    envelope.incomeTargets,
    '收入目标数据格式无效',
  ).map(parseIncomeTarget)
  const settings = asArray(envelope.settings, '设置数据格式无效').map(
    parseSetting,
  )

  assertUnique(transactions.map(({ id }) => id), '账单 ID 重复')
  assertUnique(categories.map(({ id }) => id), '分类 ID 重复')
  assertUnique(incomeSources.map(({ id }) => id), '收入渠道 ID 重复')
  assertUnique(
    incomeTargets.map(({ month, type }) => `${month}:${type}`),
    '同月份同类型的收入目标重复',
  )
  assertUnique(settings.map(({ key }) => key), '设置项重复')

  const categoriesById = new Map(
    categories.map((category) => [category.id, category]),
  )
  const sourceIds = new Set(incomeSources.map(({ id }) => id))

  for (const category of categories) {
    if (category.sourceId != null) {
      if (category.type !== 'income') {
        throw new BackupFormatError('支出分类不能关联收入渠道')
      }
      if (!sourceIds.has(category.sourceId)) {
        throw new BackupFormatError('分类关联的收入渠道不存在')
      }
    }
  }

  for (const transaction of transactions) {
    const category = categoriesById.get(transaction.categoryId)
    if (!category || category.type !== transaction.type) {
      throw new BackupFormatError('账单关联的分类不存在或类型不匹配')
    }

    const sourceId = transaction.incomeSourceId ?? null
    if (transaction.type === 'expense' && sourceId !== null) {
      throw new BackupFormatError('支出账单不能指定收入渠道')
    }
    if (sourceId !== null && !sourceIds.has(sourceId)) {
      throw new BackupFormatError('账单关联的收入渠道不存在')
    }
    if (category.sourceId != null && category.sourceId !== sourceId) {
      throw new BackupFormatError('账单收入渠道与专属分类不匹配')
    }
  }

  summarizeTransactions(transactions)
  ensureJsonCompatible(settings)

  return {
    app: APP_NAME,
    schemaVersion: DATABASE_SCHEMA_VERSION,
    exportedAt: envelope.exportedAt,
    transactions,
    categories,
    incomeSources,
    incomeTargets,
    settings,
  }
}

function parseTransaction(value: unknown): Transaction {
  const record = asRecord(value, '账单数据无效')
  const type = parseTransactionType(record.type)
  const amount = parsePositiveInteger(record.amount, '账单金额必须为正整数分')
  const transactionDate = asString(record.transactionDate, '交易日期无效')
  if (!isValidDate(transactionDate)) {
    throw new BackupFormatError('交易日期必须为有效的 YYYY-MM-DD 日期')
  }

  const transactionTime =
    record.transactionTime === undefined
      ? undefined
      : asString(record.transactionTime, '交易时间无效')
  if (
    transactionTime !== undefined &&
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(transactionTime)
  ) {
    throw new BackupFormatError('交易时间必须为 HH:mm 格式')
  }

  const deletedAt =
    record.deletedAt == null
      ? (record.deletedAt as null | undefined)
      : asTimestamp(record.deletedAt, '账单删除时间无效')

  return {
    id: asNonEmptyString(record.id, '账单 ID 无效'),
    type,
    amount,
    categoryId: asNonEmptyString(record.categoryId, '账单分类 ID 无效'),
    incomeSourceId:
      record.incomeSourceId == null
        ? (record.incomeSourceId as null | undefined)
        : asNonEmptyString(record.incomeSourceId, '账单收入渠道 ID 无效'),
    note: asString(record.note, '账单备注无效'),
    transactionDate,
    ...(transactionTime === undefined ? {} : { transactionTime }),
    ...(deletedAt === undefined ? {} : { deletedAt }),
    createdAt: asTimestamp(record.createdAt, '账单创建时间无效'),
    updatedAt: asTimestamp(record.updatedAt, '账单更新时间无效'),
  }
}

function parseCategory(value: unknown): Category {
  const record = asRecord(value, '分类数据无效')
  const type = parseTransactionType(record.type)
  const sortOrder = parseNonNegativeInteger(record.sortOrder, '分类排序无效')
  const incomeGroup = parseIncomeCategoryGroup(record.incomeGroup, type)

  return {
    id: asNonEmptyString(record.id, '分类 ID 无效'),
    name: asNonEmptyString(record.name, '分类名称不能为空'),
    type,
    sourceId:
      record.sourceId == null
        ? (record.sourceId as null | undefined)
        : asNonEmptyString(record.sourceId, '分类收入渠道 ID 无效'),
    incomeGroup,
    icon: asNonEmptyString(record.icon, '分类图标不能为空'),
    color: asNonEmptyString(record.color, '分类颜色不能为空'),
    sortOrder,
    isDefault: asBoolean(record.isDefault, '分类默认状态无效'),
    isActive: asBoolean(record.isActive, '分类启用状态无效'),
    createdAt: asTimestamp(record.createdAt, '分类创建时间无效'),
    updatedAt: asTimestamp(record.updatedAt, '分类更新时间无效'),
  }
}

function parseIncomeCategoryGroup(
  value: unknown,
  type: TransactionType,
): IncomeCategoryGroup | null {
  if (type === 'expense' && value === null) return null
  if (
    type === 'income' &&
    (value === 'basic' ||
      value === 'wechat' ||
      value === 'zhihu' ||
      value === 'other')
  ) {
    return value
  }
  throw new BackupFormatError('分类组与收支类型不匹配')
}

function parseIncomeSource(value: unknown): IncomeSource {
  const record = asRecord(value, '收入渠道数据无效')
  return {
    id: asNonEmptyString(record.id, '收入渠道 ID 无效'),
    name: asNonEmptyString(record.name, '收入渠道名称不能为空'),
    icon: asNonEmptyString(record.icon, '收入渠道图标不能为空'),
    color: asNonEmptyString(record.color, '收入渠道颜色不能为空'),
    sortOrder: parseNonNegativeInteger(record.sortOrder, '渠道排序无效'),
    isActive: asBoolean(record.isActive, '渠道启用状态无效'),
    createdAt: asTimestamp(record.createdAt, '渠道创建时间无效'),
    updatedAt: asTimestamp(record.updatedAt, '渠道更新时间无效'),
  }
}

function parseIncomeTarget(value: unknown): IncomeTarget {
  const record = asRecord(value, '收入目标数据无效')
  const month = asString(record.month, '目标月份无效')
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new BackupFormatError('目标月份必须为 YYYY-MM 格式')
  }

  if (record.type !== 'side' && record.type !== 'total') {
    throw new BackupFormatError('目标类型无效')
  }

  return {
    month,
    type: record.type,
    amount: parsePositiveInteger(record.amount, '目标金额必须为正整数分'),
    createdAt: asTimestamp(record.createdAt, '目标创建时间无效'),
    updatedAt: asTimestamp(record.updatedAt, '目标更新时间无效'),
  }
}

function parseSetting(value: unknown): Setting {
  const record = asRecord(value, '设置项数据无效')
  if (!Object.hasOwn(record, 'value')) {
    throw new BackupFormatError('设置项缺少 value 字段')
  }
  return {
    key: asNonEmptyString(record.key, '设置项 key 无效'),
    value: record.value,
    updatedAt: asTimestamp(record.updatedAt, '设置项更新时间无效'),
  }
}

function serializeBackup(backup: BackupFile): string {
  ensureJsonCompatible(backup)
  const json = JSON.stringify(backup, null, 2)
  if (!json) throw new BackupFormatError('备份数据无法序列化')
  return json
}

function ensureJsonCompatible(value: unknown): void {
  const seen = new WeakSet<object>()

  const visit = (item: unknown): void => {
    if (
      item === null ||
      typeof item === 'string' ||
      typeof item === 'boolean'
    ) {
      return
    }
    if (typeof item === 'number') {
      if (!Number.isFinite(item)) {
        throw new BackupFormatError('设置中包含无法导出的数字')
      }
      return
    }
    if (typeof item !== 'object') {
      throw new BackupFormatError('设置中包含无法导出的数据类型')
    }
    if (seen.has(item)) {
      throw new BackupFormatError('设置中包含循环引用，无法创建备份')
    }
    seen.add(item)

    if (Array.isArray(item)) {
      for (const entry of item) visit(entry)
      seen.delete(item)
      return
    }

    if (Object.getPrototypeOf(item) !== Object.prototype) {
      throw new BackupFormatError('设置中包含不支持的对象类型')
    }
    for (const entry of Object.values(item)) visit(entry)
    seen.delete(item)
  }

  visit(value)
}

function upsertLastBackupSetting(settings: Setting[], timestamp: string): void {
  const setting: Setting = {
    key: 'lastBackupAt',
    value: timestamp,
    updatedAt: timestamp,
  }
  const index = settings.findIndex(({ key }) => key === setting.key)
  if (index === -1) settings.push(setting)
  else settings[index] = setting
}

function formatLocalDate(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('')
}

function isValidDate(value: string): boolean {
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

function asRecord(value: unknown, message: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BackupFormatError(message)
  }
  return value as Record<string, unknown>
}

function asArray(value: unknown, message: string): unknown[] {
  if (!Array.isArray(value)) throw new BackupFormatError(message)
  return value
}

function asString(value: unknown, message: string): string {
  if (typeof value !== 'string') throw new BackupFormatError(message)
  return value
}

function asNonEmptyString(value: unknown, message: string): string {
  const text = asString(value, message)
  if (!text.trim()) throw new BackupFormatError(message)
  return text
}

function asBoolean(value: unknown, message: string): boolean {
  if (typeof value !== 'boolean') throw new BackupFormatError(message)
  return value
}

function parseTransactionType(value: unknown): TransactionType {
  if (value !== 'income' && value !== 'expense') {
    throw new BackupFormatError('账单收支类型无效')
  }
  return value
}

function parsePositiveInteger(value: unknown, message: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    throw new BackupFormatError(message)
  }
  return value
}

function parseNonNegativeInteger(value: unknown, message: string): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new BackupFormatError(message)
  }
  return value
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match =
    /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/.exec(
      value,
    )
  return (
    match !== null &&
    isValidDate(match[1]) &&
    !Number.isNaN(Date.parse(value))
  )
}

function asTimestamp(value: unknown, message: string): string {
  if (!isTimestamp(value)) throw new BackupFormatError(message)
  return value
}

function assertUnique(values: string[], message: string): void {
  if (new Set(values).size !== values.length) {
    throw new BackupFormatError(message)
  }
}
