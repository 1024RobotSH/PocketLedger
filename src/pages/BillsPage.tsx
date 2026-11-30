import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  Trash2,
} from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type { Category, IncomeSource } from '../database/types'
import BillEditDialog from '../components/BillEditDialog'
import {
  getBillFilterOptions,
  listBills,
  type BillFilters,
  type BillFilterOptions,
  type BillListItem,
  type BillListPage,
} from '../services/billService'
import { deleteBill, restoreBill } from '../services/billService'
import { categoryIcon } from '../utils/categoryIcon'
import './BillsPage.css'

interface BillsPageProps {
  showEmoji: boolean
  onToast: (message: string) => void
}

interface FilterParseResult {
  filters: BillFilters
  error?: string
}

interface BillRequestState {
  key: string
  page?: BillListPage
  error?: string
}

interface PendingUndo {
  transactionId: string
  categoryName: string
}

const defaultOptions: BillFilterOptions = {
  categories: [],
  incomeSources: [],
}
function BillsPage({ showEmoji, onToast }: BillsPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [filterOptions, setFilterOptions] =
    useState<BillFilterOptions>(defaultOptions)
  const [optionsError, setOptionsError] = useState('')
  const [requestState, setRequestState] = useState<BillRequestState>()
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [undo, setUndo] = useState<PendingUndo>()
  const [mutationError, setMutationError] = useState('')
  const [editingItem, setEditingItem] = useState<BillListItem>()

  const queryString = searchParams.toString()
  const params = useMemo(() => new URLSearchParams(queryString), [queryString])
  const parsedFilters = useMemo(() => parseBillFilters(params), [params])
  const page = parsePage(params.get('page'))
  const requestKey = `${queryString}|${refreshVersion}`
  const currentRequest =
    requestState?.key === requestKey ? requestState : undefined
  const isLoading =
    !parsedFilters.error && !currentRequest?.page && !currentRequest?.error
  const pageData = currentRequest?.page
  const loadError =
    parsedFilters.error ?? currentRequest?.error ?? optionsError
  const from = getReturnPath(params.get('from'))
  const routeState =
    typeof location.state === 'object' && location.state !== null
      ? (location.state as { sourceScrollY?: unknown })
      : undefined
  const sourceScrollY =
    typeof routeState?.sourceScrollY === 'number'
      ? routeState.sourceScrollY
      : undefined
  const transactionId = params.get('transactionId')
  const queryEditingItem = transactionId
    ? pageData?.items.find(
        ({ transaction }) => transaction.id === transactionId,
      )
    : undefined
  const activeEditingItem = editingItem ?? queryEditingItem

  useEffect(() => {
    let active = true
    getBillFilterOptions()
      .then((options) => {
        if (active) {
          setFilterOptions(options)
          setOptionsError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setOptionsError(
            cause instanceof Error ? cause.message : '读取筛选选项失败',
          )
        }
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (parsedFilters.error) return
    let active = true
    listBills(parsedFilters.filters, page)
      .then((result) => {
        if (active) setRequestState({ key: requestKey, page: result })
      })
      .catch((cause: unknown) => {
        if (active) {
          setRequestState({
            key: requestKey,
            error: cause instanceof Error ? cause.message : '读取账单失败',
          })
        }
      })
    return () => {
      active = false
    }
  }, [page, parsedFilters, requestKey])

  useEffect(() => {
    if (!undo) return
    const timeout = window.setTimeout(() => setUndo(undefined), 5000)
    return () => window.clearTimeout(timeout)
  }, [undo])

  const updateQuery = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '') next.delete(key)
      else next.set(key, value)
    }
    if (!Object.prototype.hasOwnProperty.call(updates, 'page')) {
      next.delete('page')
    }
    setSearchParams(next, { replace: true })
  }

  const handleDelete = async (item: BillListItem) => {
    setMutationError('')
    try {
      await deleteBill(item.transaction.id)
      setUndo({
        transactionId: item.transaction.id,
        categoryName: item.category.name,
      })
      setRefreshVersion((version) => version + 1)
    } catch (cause) {
      setMutationError(
        cause instanceof Error ? cause.message : '删除账单失败，请重试',
      )
    }
  }

  const handleUndo = async () => {
    if (!undo) return
    setMutationError('')
    try {
      await restoreBill(undo.transactionId)
      setUndo(undefined)
      setRefreshVersion((version) => version + 1)
      onToast('已撤销删除')
    } catch (cause) {
      setMutationError(
        cause instanceof Error ? cause.message : '撤销删除失败，请重试',
      )
    }
  }

  const handleEditSaved = () => {
    setEditingItem(undefined)
    if (params.has('transactionId')) updateQuery({ transactionId: null })
    setRefreshVersion((version) => version + 1)
    onToast('账单已更新')
  }
  const closeEditor = () => {
    setEditingItem(undefined)
    if (params.has('transactionId')) updateQuery({ transactionId: null })
  }

  return (
    <section aria-labelledby="bills-title">
      <header className="secondary-page-header">
        <button
          aria-label="返回来源页面"
          className="back-button"
          onClick={() =>
            navigate(
              from,
              sourceScrollY === undefined
                ? undefined
                : { state: { restoreScrollY: sourceScrollY } },
            )
          }
          type="button"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div>
          <h1 className="page-title" id="bills-title">账单</h1>
          <p className="page-subtitle">
            {pageData ? `共 ${pageData.total} 笔记录` : '筛选与管理你的账单'}
          </p>
        </div>
      </header>

      <BillFilterForm
        categories={filterOptions.categories}
        incomeSources={filterOptions.incomeSources}
        key={queryString}
        params={params}
        onApply={(updates) => updateQuery(updates)}
        onClear={() => {
          const next = new URLSearchParams()
          const fromValue = params.get('from')
          if (fromValue) next.set('from', fromValue)
          setSearchParams(next, { replace: true })
        }}
        showEmoji={showEmoji}
      />

      {mutationError && (
        <p className="bill-page-error" role="alert">{mutationError}</p>
      )}
      {loadError && (
        <div className="bill-load-error" role="alert">
          <p>账单加载失败：{loadError}</p>
          <button
            className="secondary-button"
            onClick={() => setRefreshVersion((version) => version + 1)}
            type="button"
          >
            重试
          </button>
        </div>
      )}

      {!loadError && isLoading && (
        <section className="card bill-loading" aria-live="polite">
          正在读取账单…
        </section>
      )}

      {!loadError && pageData && (
        <>
          {pageData.items.length > 0 ? (
            <div className="bill-groups">
              {groupByDate(pageData.items).map(([date, items]) => (
                <section className="bill-date-group" key={date}>
                  <h2>{formatDateHeading(date)}</h2>
                  <div className="card bill-list">
                    {items.map((item) => (
                      <article className="bill-list-row" key={item.transaction.id}>
                        <button
                          className="bill-list-main"
                          onClick={() => setEditingItem(item)}
                          type="button"
                        >
                          <span
                            aria-hidden="true"
                            className={`bill-category-icon ${item.transaction.type}`}
                          >
                            {categoryIcon(
                              item.category.id,
                              item.category.icon,
                              showEmoji,
                              21,
                            )}
                          </span>
                          <span className="bill-list-description">
                            <span className="bill-list-title">
                              <strong>{item.category.name}</strong>
                              {item.incomeSource && (
                                <span className="bill-list-source">
                                  {item.incomeSource.name}
                                </span>
                              )}
                            </span>
                            <span className="bill-list-note">
                              {item.transaction.note || '—'}
                              {item.transaction.transactionTime
                                ? ` · ${item.transaction.transactionTime}`
                                : ''}
                            </span>
                          </span>
                          <strong
                            className={`bill-list-amount ${item.transaction.type}`}
                          >
                            {item.transaction.type === 'income' ? '+' : '−'}¥
                            {formatCents(item.transaction.amount)}
                          </strong>
                        </button>
                        <button
                          aria-label={`删除${item.category.name}账单`}
                          className="bill-delete-button"
                          onClick={() => void handleDelete(item)}
                          type="button"
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="card bills-empty">
              <p>{hasAnyFilter(parsedFilters.filters) ? '没有符合条件的账单' : '暂无账单记录'}</p>
              {hasAnyFilter(parsedFilters.filters) && (
                <button
                  className="text-button"
                  onClick={() => {
                    const next = new URLSearchParams()
                    const fromValue = params.get('from')
                    if (fromValue) next.set('from', fromValue)
                    setSearchParams(next, { replace: true })
                  }}
                  type="button"
                >
                  清除筛选
                </button>
              )}
            </section>
          )}

          {pageData.total > pageData.pageSize && (
            <nav aria-label="账单分页" className="bill-pagination">
              <button
                className="secondary-button"
                disabled={page <= 1}
                onClick={() => updateQuery({ page: String(page - 1) })}
                type="button"
              >
                <ChevronLeft size={18} aria-hidden="true" />
                上一页
              </button>
              <span>
                第 {page} / {Math.ceil(pageData.total / pageData.pageSize)} 页
              </span>
              <button
                className="secondary-button"
                disabled={!pageData.hasMore}
                onClick={() => updateQuery({ page: String(page + 1) })}
                type="button"
              >
                下一页
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}

      {undo && (
        <div className="toast bill-undo-toast" role="status" aria-live="polite">
          <span>已删除账单「{undo.categoryName}」</span>
          <button onClick={() => void handleUndo()} type="button">
            撤销
          </button>
        </div>
      )}

      {activeEditingItem && (
        <BillEditDialog
          categories={filterOptions.categories}
          incomeSources={filterOptions.incomeSources}
          item={activeEditingItem}
          onClose={closeEditor}
          onSaved={handleEditSaved}
          showEmoji={showEmoji}
        />
      )}
    </section>
  )
}

function BillFilterForm({
  categories,
  incomeSources,
  params,
  onApply,
  onClear,
  showEmoji,
}: {
  categories: Category[]
  incomeSources: IncomeSource[]
  params: URLSearchParams
  onApply: (updates: Record<string, string | null>) => void
  onClear: () => void
  showEmoji: boolean
}) {
  const [startDate, setStartDate] = useState(params.get('startDate') ?? '')
  const [endDate, setEndDate] = useState(params.get('endDate') ?? '')
  const [type, setType] = useState(
    params.get('type') ??
      (params.has('sourceId') ? 'income' : ''),
  )
  const [categoryId, setCategoryId] = useState(params.get('categoryId') ?? '')
  const [sourceId, setSourceId] = useState(params.get('sourceId') ?? 'all')
  const [minAmount, setMinAmount] = useState(params.get('minAmount') ?? '')
  const [maxAmount, setMaxAmount] = useState(params.get('maxAmount') ?? '')
  const [keyword, setKeyword] = useState(params.get('keyword') ?? '')
  const [error, setError] = useState('')

  const availableCategories = categories.filter((category) => {
    if (type && category.type !== type) return false
    if (sourceId !== 'all') {
      if (type === 'expense') return false
      return (
        category.type === 'income' &&
        (category.sourceId == null ||
          category.sourceId === (sourceId === 'none' ? null : sourceId))
      )
    }
    return true
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const minimum = parseAmountFilter(minAmount)
    const maximum = parseAmountFilter(maxAmount)
    if (minimum.error || maximum.error) {
      setError(minimum.error ?? maximum.error ?? '金额范围无效')
      return
    }
    if (
      minimum.cents !== undefined &&
      maximum.cents !== undefined &&
      minimum.cents > maximum.cents
    ) {
      setError('最低金额不能大于最高金额')
      return
    }
    setError('')

    const updates: Record<string, string | null> = {
      startDate: startDate || null,
      endDate: endDate || null,
      type: type || null,
      categoryId: categoryId || null,
      sourceId: sourceId === 'all' ? null : sourceId,
      minAmount: minAmount || null,
      maxAmount: maxAmount || null,
      keyword: keyword.trim() || null,
    }
    onApply(updates)
  }

  return (
    <form className="card bill-filter-card" onSubmit={handleSubmit}>
      <label className="bill-search-field">
        <Search size={18} aria-hidden="true" />
        <input
          aria-label="关键词"
          onChange={(event) => setKeyword(event.currentTarget.value)}
          placeholder="搜索备注、分类或渠道"
          value={keyword}
        />
      </label>

      <div className="bill-filter-grid">
        <label className="bill-filter-field">
          <span>开始日期</span>
          <input
            onChange={(event) => setStartDate(event.currentTarget.value)}
            type="date"
            value={startDate}
          />
        </label>
        <label className="bill-filter-field">
          <span>结束日期</span>
          <input
            onChange={(event) => setEndDate(event.currentTarget.value)}
            type="date"
            value={endDate}
          />
        </label>
        <label className="bill-filter-field">
          <span>收支类型</span>
          <select
            onChange={(event) => {
              const nextType = event.currentTarget.value
              setType(nextType)
              setCategoryId('')
              if (nextType !== 'income') setSourceId('all')
            }}
            value={type}
          >
            <option value="">全部收支</option>
            <option value="income">收入</option>
            <option value="expense">支出</option>
          </select>
        </label>
        <label className="bill-filter-field">
          <span>分类</span>
          <select
            onChange={(event) => setCategoryId(event.currentTarget.value)}
            value={categoryId}
          >
            <option value="">全部分类</option>
            {availableCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {showEmoji ? `${category.icon} ` : ''}
                {category.name}
                {!category.isActive ? '（已停用）' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="bill-filter-field">
          <span>收入渠道</span>
          <select
            onChange={(event) => {
              const nextSource = event.currentTarget.value
              setSourceId(nextSource)
              setCategoryId('')
              if (nextSource !== 'all') setType('income')
            }}
            value={sourceId}
          >
            <option value="all">全部渠道</option>
            <option value="none">未指定渠道</option>
            {incomeSources.map((source) => (
              <option key={source.id} value={source.id}>
                {source.name}
                {!source.isActive ? '（已停用）' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="bill-filter-field">
          <span>最低金额（元）</span>
          <input
            inputMode="decimal"
            onChange={(event) => setMinAmount(event.currentTarget.value)}
            placeholder="不限"
            value={minAmount}
          />
        </label>
        <label className="bill-filter-field">
          <span>最高金额（元）</span>
          <input
            inputMode="decimal"
            onChange={(event) => setMaxAmount(event.currentTarget.value)}
            placeholder="不限"
            value={maxAmount}
          />
        </label>
      </div>

      {error && <p className="bill-form-error" role="alert">{error}</p>}
      <div className="bill-filter-actions">
        <button className="secondary-button" onClick={onClear} type="button">
          清除筛选
        </button>
        <button className="primary-button" type="submit">应用筛选</button>
      </div>
    </form>
  )
}

function parseBillFilters(params: URLSearchParams): FilterParseResult {
  const filters: BillFilters = {}
  const startDate = params.get('startDate')
  const endDate = params.get('endDate')
  const type = params.get('type')
  const categoryId = params.get('categoryId')
  const sourceId = params.get('sourceId')
  const keyword = params.get('keyword')

  if (startDate) filters.startDate = startDate
  if (endDate) filters.endDate = endDate
  if (type === 'income' || type === 'expense') filters.type = type
  else if (type) return { filters, error: '收支类型筛选无效' }
  if (categoryId) filters.categoryId = categoryId
  if (sourceId !== null) {
    if (!sourceId) return { filters, error: '收入渠道筛选无效' }
    filters.incomeSourceId = sourceId === 'none' ? null : sourceId
    if (!filters.type && type !== 'expense') filters.type = 'income'
  }
  if (keyword) filters.keyword = keyword

  const minimum = parseAmountFilter(params.get('minAmount') ?? '')
  const maximum = parseAmountFilter(params.get('maxAmount') ?? '')
  if (minimum.error || maximum.error) {
    return {
      filters,
      error: minimum.error ?? maximum.error ?? '金额筛选条件无效',
    }
  }
  if (minimum.cents !== undefined) filters.minAmount = minimum.cents
  if (maximum.cents !== undefined) filters.maxAmount = maximum.cents
  if (
    filters.minAmount !== undefined &&
    filters.maxAmount !== undefined &&
    filters.minAmount > filters.maxAmount
  ) {
    return { filters, error: '最低金额不能大于最高金额' }
  }
  return { filters }
}

function parseAmountFilter(value: string): {
  cents?: number
  error?: string
} {
  const normalized = value.trim()
  if (!normalized) return {}
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(normalized)) {
    return { error: '金额范围必须为非负数，最多保留两位小数' }
  }
  const [yuanPart, centsPart = ''] = normalized.split('.')
  const yuan = Number(yuanPart || '0')
  const cents = Number(centsPart.padEnd(2, '0'))
  const total = yuan * 100 + cents
  return Number.isSafeInteger(total)
    ? { cents: total }
    : { error: '金额范围超出可支持的最大值' }
}

function parsePage(value: string | null): number {
  if (!value || !/^[1-9]\d*$/.test(value)) return 1
  const page = Number(value)
  return Number.isSafeInteger(page) ? page : 1
}

function getReturnPath(value: string | null): string {
  if (value === '/') return '/'
  if (value && /^\/insights(?:\/side-income)?(?:[?#]|$)/.test(value)) return value
  if (value && /^\/profile(?:[?#]|$)/.test(value)) return value
  return '/'
}

function groupByDate(items: BillListItem[]): [string, BillListItem[]][] {
  const groups = new Map<string, BillListItem[]>()
  for (const item of items) {
    const date = item.transaction.transactionDate
    const group = groups.get(date) ?? []
    group.push(item)
    groups.set(date, group)
  }
  return [...groups.entries()]
}

function formatDateHeading(value: string): string {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date(year, month - 1, day))
}

function formatCents(amount: number): string {
  return `${Math.floor(amount / 100).toLocaleString('zh-CN')}.${String(
    amount % 100,
  ).padStart(2, '0')}`
}

function hasAnyFilter(filters: BillFilters): boolean {
  return Object.values(filters).some((value) => value !== undefined)
}

export default BillsPage
