import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ChartNoAxesCombined, ChevronRight } from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type {
  IncomeCategoryGroup,
  IncomeTargetType,
  TransactionType,
} from '../database/types'
import {
  getCurrentLocalDate,
  getCurrentLocalMonth,
} from '../services/transactionService'
import {
  getIncomeTargetHistory,
  getIncomeTargetProgress,
  getCategoryStatistics,
  getLastMonthsTrend,
  getOverviewStatistics,
  getSideIncomeStatistics,
  setIncomeTarget,
  type IncomeTargetHistoryItem,
  type IncomeTargetProgress,
  type CategoryStatistics,
  type ExpenseTrendPoint,
  type MonthTrendPoint,
  type OverviewStatistics,
  type SideIncomeStatistics,
  type StatisticsGroup,
  type StatisticsRange,
} from '../services/statisticsService'
import './InsightsPage.css'

const INSIGHT_PERIOD_OPTIONS: Array<{ value: StatisticsRange; label: string }> = [
  { value: '1-month', label: '本月' },
  { value: '3-months', label: '3个月' },
  { value: '6-months', label: '6个月' },
  { value: '12-months', label: '12个月' },
  { value: '24-months', label: '24个月' },
]

const CALENDAR_PERIOD_OPTIONS: Array<{ value: StatisticsRange; label: string }> = [
  { value: 'day', label: '本日' },
  { value: 'week', label: '本周' },
  { value: 'month', label: '本月' },
  { value: 'year', label: '本年' },
  { value: 'custom', label: '自定义' },
]

const incomeCategoryGroupLabels: Record<IncomeCategoryGroup, string> = {
  basic: '基础收入',
  wechat: '公众号',
  zhihu: '知乎平台',
  other: '其他收入',
}

interface InsightsPageProps {
  showEmoji: boolean
}

interface PeriodControls {
  searchParams: URLSearchParams
  range: StatisticsRange
  customRange: { startDate: string; endDate: string } | undefined
  customStartDate: string
  customEndDate: string
  setCustomStartDate: (value: string) => void
  setCustomEndDate: (value: string) => void
  selectRange: (value: StatisticsRange) => void
  applyCustomRange: (event: FormEvent<HTMLFormElement>) => void
}

export function InsightsPage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const controls = usePeriodControls()
  const [statistics, setStatistics] = useState<OverviewStatistics>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [monthlyTrend6, setMonthlyTrend6] = useState<MonthTrendPoint[]>([])
  const startDate = controls.customRange?.startDate
  const endDate = controls.customRange?.endDate

  useEffect(() => {
    let active = true
    getOverviewStatistics(
      controls.range,
      startDate && endDate ? { startDate, endDate } : undefined,
    )
      .then((result) => {
        if (active) {
          setStatistics(result)
          setLoadError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setStatistics(undefined)
          setLoadError(cause instanceof Error ? cause.message : '统计数据读取失败')
        }
      })
    return () => {
      active = false
    }
  }, [controls.range, startDate, endDate, refresh])

  useEffect(() => {
    let active = true
    getLastMonthsTrend(6)
      .then((result) => {
        if (active) setMonthlyTrend6(result)
      })
      .catch(() => { /* ignore */ })
    return () => { active = false }
  }, [refresh])

  return (
    <section aria-labelledby="insights-title" className="insights-page">
      <PageHeader
        title="洞察"
        subtitle="收支关系与消费提醒"
        showEmoji={showEmoji}
      />
      <PeriodSelector controls={controls} options={INSIGHT_PERIOD_OPTIONS} />
      {loadError ? (
        <LoadError
          message={loadError}
          onRetry={() => setRefresh((version) => version + 1)}
        />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">
          正在整理你的收支…
        </div>
      ) : (
        <section className="card insights-summary" aria-label="收支关系">
          <div className="insights-summary-main">
            <span className="supporting-text">{periodLabel(controls.range)}结余</span>
            <strong className={statistics.balance >= 0 ? 'income-text' : 'expense-text'}>
              {formatSignedMoney(statistics.balance)}
            </strong>
          </div>
          <div className="insights-summary-grid">
            <SummaryMetric label="收入" amount={statistics.income} type="income" />
            <SummaryMetric label="支出" amount={statistics.expense} type="expense" />
          </div>
          <div className="insights-comparison-grid">
            <ComparisonMetric
              label="支出 / 收入"
              value={formatPercent(statistics.expenseIncomeRatio)}
            />
            <ComparisonMetric
              label="收入较上期"
              value={formatChange(statistics.incomeChangeRate)}
            />
            <ComparisonMetric
              label="支出较上期"
              value={formatChange(statistics.expenseChangeRate)}
            />
          </div>
        </section>
      )}

      <MonthlyBalanceLineCard data={monthlyTrend6} />

      <div className="insights-quick-links">
        <button
          className="quick-link-row quick-link-income"
          onClick={() => navigate('/income-analysis')}
          type="button"
        >
          <span className="quick-link-icon quick-link-icon-income" aria-hidden="true">📈</span>
          <span className="quick-link-label">总收入分析</span>
          <ChevronRight size={18} aria-hidden="true" className="quick-link-chevron" />
        </button>
        <button
          className="quick-link-row quick-link-expense"
          onClick={() => navigate('/expense-analysis')}
          type="button"
        >
          <span className="quick-link-icon quick-link-icon-expense" aria-hidden="true">📉</span>
          <span className="quick-link-label">总支出分析</span>
          <ChevronRight size={18} aria-hidden="true" className="quick-link-chevron" />
        </button>
        <button
          className="quick-link-row quick-link-income"
          onClick={() => navigate('/side-income-analysis')}
          type="button"
        >
          <span className="quick-link-icon quick-link-icon-income" aria-hidden="true">🪙</span>
          <span className="quick-link-label">副业收入分析</span>
          <ChevronRight size={18} aria-hidden="true" className="quick-link-chevron" />
        </button>
        <button
          className="quick-link-row quick-link-insight"
          onClick={() => navigate('/insight-results')}
          type="button"
        >
          <span className="quick-link-icon quick-link-icon-insight" aria-hidden="true">🔍</span>
          <span className="quick-link-label">消费洞察结果</span>
          <ChevronRight size={18} aria-hidden="true" className="quick-link-chevron" />
        </button>
      </div>
    </section>
  )
}

export function ExpensePage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const controls = usePeriodControls()
  const [statistics, setStatistics] = useState<OverviewStatistics>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const startDate = controls.customRange?.startDate
  const endDate = controls.customRange?.endDate

  useEffect(() => {
    let active = true
    getOverviewStatistics(
      controls.range,
      startDate && endDate ? { startDate, endDate } : undefined,
    )
      .then((result) => {
        if (active) {
          setStatistics(result)
          setLoadError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setStatistics(undefined)
          setLoadError(cause instanceof Error ? cause.message : '支出统计读取失败')
        }
      })
    return () => {
      active = false
    }
  }, [controls.range, startDate, endDate, refresh])

  const openBills = (filters: BillNavigationFilters) =>
    navigateToBills(navigate, location.pathname, location.search, filters)

  return (
    <section aria-labelledby="expense-title" className="insights-page">
      <PageHeader
        title="支出"
        titleId="expense-title"
        subtitle="只看日常消费"
        showEmoji={showEmoji}
      />
      <PeriodSelector controls={controls} />
      {loadError ? (
        <LoadError
          message={loadError}
          onRetry={() => setRefresh((version) => version + 1)}
        />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">正在整理支出…</div>
      ) : (
        <>
          <section className="card insights-summary" aria-label="支出总览">
            <div className="insights-summary-main">
              <span className="supporting-text">{periodLabel(controls.range)}总支出</span>
              <strong className="expense-text">-{formatMoney(statistics.expense)}</strong>
            </div>
            <div className="insights-summary-grid">
              <MetricValue label="支出笔数" value={`${statistics.expenseCount} 笔`} />
              <ComparisonMetric
                label="较上期"
                value={formatChange(statistics.expenseChangeRate)}
              />
            </div>
            <div className="insights-comparison-grid expense-comparison-grid">
              <ComparisonMetric
                label="日均支出"
                value={`-${formatMoney(statistics.averageDailyExpense)}`}
              />
              <ComparisonMetric
                label="单笔最高"
                value={statistics.highestExpense
                  ? `-${formatMoney(statistics.highestExpense.amount)}`
                  : '暂无数据'}
              />
            </div>
          </section>

          <SectionHeading title="支出分类" detail={`${statistics.expenseCount} 笔`} />
          <CategoryStatisticsSelector
            categories={statistics.expenseCategoryOptions}
            type="expense"
            onSelect={(categoryId) =>
              navigateToCategoryStatistics(
                navigate,
                location.pathname,
                location.search,
                categoryId,
                'expense',
              )
            }
          />
          <section className="card analytics-card" id="expense-statistics">
            <BreakdownList
              groups={statistics.expenseCategories}
              color="expense"
              emptyText="所选周期暂无支出记录"
              onSelect={(group) =>
                navigateToCategoryStatistics(
                  navigate,
                  location.pathname,
                  location.search,
                  group.id,
                  'expense',
                )
              }
            />
          </section>

          <SectionHeading
            title={expenseTrendTitle(controls.range)}
            detail={periodLabel(controls.range)}
          />
          <section className="card analytics-card">
            <ExpenseTrendChart
              range={controls.range}
              statistics={statistics}
              onSelectCategory={(categoryId) =>
                navigateToCategoryStatistics(
                  navigate,
                  location.pathname,
                  location.search,
                  categoryId,
                  'expense',
                )
              }
              onSelectPeriod={(startDate, endDate) =>
                openBills({ type: 'expense', startDate, endDate })
              }
            />
          </section>
        </>
      )}
    </section>
  )
}

export function SideIncomePage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const controls = usePeriodControls()
  const [statistics, setStatistics] = useState<SideIncomeStatistics>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [selectedGroup, setSelectedGroup] = useState<'all' | IncomeCategoryGroup>('all')
  const startDate = controls.customRange?.startDate
  const endDate = controls.customRange?.endDate

  useEffect(() => {
    let active = true
    getSideIncomeStatistics(
      controls.range,
      startDate && endDate ? { startDate, endDate } : undefined,
    )
      .then((result) => {
        if (active) {
          setStatistics(result)
          setLoadError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setStatistics(undefined)
          setLoadError(cause instanceof Error ? cause.message : '副业统计读取失败')
        }
      })
    return () => {
      active = false
    }
  }, [controls.range, startDate, endDate, refresh])

  const openBills = (filters: BillNavigationFilters) =>
    navigateToBills(navigate, location.pathname, location.search, filters)

  const getCategoryGroup = (categoryId: string): IncomeCategoryGroup | undefined =>
    statistics?.incomeCategoryOptions.find((c) => c.id === categoryId)?.incomeGroup ??
    undefined

  const filteredCategories =
    selectedGroup === 'all'
      ? statistics?.incomeCategories ?? []
      : (statistics?.incomeCategories ?? []).filter(
          (cat) => getCategoryGroup(cat.id) === selectedGroup,
        )

  const chartSeries: StatisticsGroup[] =
    selectedGroup === 'all'
      ? statistics?.incomeGroups ?? []
      : filteredCategories

  const chartTotal = chartSeries.reduce((sum, g) => sum + g.amount, 0)

  const selectedSourceId: 'wechat' | 'zhihu' | null =
    selectedGroup === 'wechat' || selectedGroup === 'zhihu' ? selectedGroup : null

  return (
    <section aria-labelledby="side-income-title" className="insights-page">
      <PageHeader
        title="收入"
        titleId="side-income-title"
        subtitle="全部收入分类与副业渠道统计"
        showEmoji={showEmoji}
      />
      <PeriodSelector controls={controls} />

      {loadError ? (
        <LoadError
          message={loadError}
          onRetry={() => setRefresh((version) => version + 1)}
        />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">
          正在整理收入数据…
        </div>
      ) : (
        <>
          <section className="card side-income-summary">
            <span className="supporting-text">
              {periodLabel(controls.range)}总收入
            </span>
            <strong className="side-income-total income-text">
              {formatSignedMoney(statistics.periodAmount)}
            </strong>
            <div className="side-income-summary-grid">
              <SummaryMetric label="本年度累计" amount={statistics.yearToDate} type="income" />
              <SummaryMetric label="历史累计" amount={statistics.allTime} type="income" />
              <ComparisonMetric
                label="副业占本月收入"
                value={formatPercent(statistics.shareOfTotalIncome)}
              />
              <ComparisonMetric
                label="较上期"
                value={formatChange(statistics.periodChangeRate)}
              />
            </div>
          </section>

          <SectionHeading title="收入分类组" detail="选择分类查看详细统计" />
          <IncomeGroupSelector
            selected={selectedGroup}
            onChange={(group) => setSelectedGroup(group)}
          />

          <SectionHeading
            title="收入统计"
            detail={`+${formatMoney(chartTotal)} · ${chartSeries.length} 项`}
          />
          <IncomeStatisticsChart
            series={chartSeries}
            onSelect={(group) =>
              selectedGroup === 'all'
                ? setSelectedGroup(group.id as IncomeCategoryGroup)
                : navigateToCategoryStatistics(
                    navigate,
                    location.pathname,
                    location.search,
                    group.id,
                    'income',
                  )
            }
          />
          <section className="card analytics-card">
            <BreakdownList
              groups={filteredCategories}
              color="income"
              emptyText={
                selectedGroup === 'all'
                  ? '所选周期暂无收入记录'
                  : `${groupLabel(selectedGroup)}所选周期暂无收入`
              }
              onSelect={(group) =>
                navigateToCategoryStatistics(
                  navigate,
                  location.pathname,
                  location.search,
                  group.id,
                  'income',
                )
              }
            />
          </section>

          {selectedSourceId && statistics.sources.length > 0 && (() => {
            const item = statistics.sources.find(
              (s) => s.source.id === selectedSourceId,
            )
            if (!item) return null
            return (
              <>
                <SectionHeading title="渠道表现" detail="所选周期 · 年累计 · 历史" />
                <section className="card channel-card" key={item.source.id}>
                  <button
                    className="channel-card-heading"
                    onClick={() =>
                      openBills({
                        type: 'income',
                        sourceId: item.source.id,
                        startDate: statistics.period.startDate,
                        endDate: statistics.period.endDate,
                      })
                    }
                    type="button"
                  >
                    <span className={`channel-icon ${sourceColorClass(item.source.id)}`}>
                      {showEmoji ? item.source.icon : <ChartNoAxesCombined aria-hidden="true" />}
                    </span>
                    <span className="channel-name">{item.source.name}</span>
                    <strong className="income-text">{formatSignedMoney(item.periodAmount)}</strong>
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                  <div className="channel-metrics">
                    <MetricValue label="本年度" value={`+${formatMoney(item.yearToDate)}`} />
                    <MetricValue label="历史累计" value={`+${formatMoney(item.allTime)}`} />
                    <MetricValue
                      label="月均"
                      value={item.monthlyAverage === undefined ? '暂无数据' : `+${formatMoney(item.monthlyAverage)}`}
                    />
                    <MetricValue
                      label="最高月份"
                      value={item.highestMonth
                        ? `${item.highestMonth.month} +${formatMoney(item.highestMonth.amount)}`
                        : '暂无数据'}
                    />
                    <MetricValue label="较上月" value={formatChange(item.monthChangeRate)} />
                  </div>
                  <BreakdownList
                    title="所选周期类别"
                    groups={item.categories}
                    color="income"
                    emptyText="所选周期暂无该渠道收入"
                    onSelect={(group) =>
                      navigateToCategoryStatistics(
                        navigate,
                        location.pathname,
                        location.search,
                        group.id,
                        'income',
                      )
                    }
                  />
                  <BreakdownList
                    title="历史累计类别"
                    groups={item.historicalCategories}
                    color="income"
                    emptyText="暂无历史类别数据"
                    onSelect={(group) =>
                      openBills({
                        type: 'income',
                        sourceId: item.source.id,
                        categoryId: group.id,
                      })
                    }
                  />
                </section>
              </>
            )
          })()}

          {selectedGroup === 'all' && (
            <>
              {statistics.period.days > 31 && statistics.monthlyTrend.length > 1 && (
                <>
                  <SectionHeading title="渠道月度收入" detail="点击月份查看账单" />
                  <section className="card analytics-card">
                    <SideIncomeTrend
                      statistics={statistics}
                      onSelect={(month) =>
                        openBills({ type: 'income', startDate: month.startDate, endDate: month.endDate })
                      }
                    />
                    <div className="chart-legend">
                      {statistics.sources.map(({ source }) => (
                        <span key={source.id}>
                          <i className={`legend-dot ${sourceColorClass(source.id)}`} />
                          {source.name}
                        </span>
                      ))}
                    </div>
                  </section>
                </>
              )}
            </>
          )}

        </>
      )}
    </section>
  )
}

export function CategoryStatisticsPage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const controls = usePeriodControls()
  const categoryId = controls.searchParams.get('categoryId') ?? ''
  const requestedType: TransactionType =
    controls.searchParams.get('type') === 'income' ? 'income' : 'expense'
  const startDate = controls.customRange?.startDate
  const endDate = controls.customRange?.endDate
  const [refresh, setRefresh] = useState(0)
  const [requestState, setRequestState] = useState<{
    key: string
    statistics?: CategoryStatistics
    error?: string
  }>()
  const requestKey = [
    categoryId,
    controls.range,
    startDate ?? '',
    endDate ?? '',
    refresh,
  ].join('|')
  const currentRequest =
    requestState?.key === requestKey ? requestState : undefined
  const statistics = currentRequest?.statistics
  const loadError = !categoryId
    ? '缺少分类信息'
    : currentRequest?.error ?? ''
  const routeState =
    typeof location.state === 'object' && location.state !== null
      ? (location.state as { sourceScrollY?: unknown })
      : undefined
  const sourceScrollY =
    typeof routeState?.sourceScrollY === 'number'
      ? routeState.sourceScrollY
      : undefined

  useEffect(() => {
    let active = true
    if (!categoryId) return

    getCategoryStatistics(
      categoryId,
      controls.range,
      startDate && endDate ? { startDate, endDate } : undefined,
    )
      .then((result) => {
        if (!active) return
        if (!result) {
          setRequestState({ key: requestKey, error: '找不到该分类' })
          return
        }
        setRequestState({ key: requestKey, statistics: result })
      })
      .catch((cause: unknown) => {
        if (active) {
          setRequestState({
            key: requestKey,
            error: cause instanceof Error ? cause.message : '分类统计读取失败',
          })
        }
      })
    return () => {
      active = false
    }
  }, [categoryId, controls.range, startDate, endDate, refresh, requestKey])

  void controls.searchParams.get('from')
  const openBills = (filters: BillNavigationFilters) =>
    navigateToBills(navigate, location.pathname, location.search, filters)
  const selectCategory = (nextCategoryId: string) => {
    const category = statistics?.categories.find(
      ({ id }) => id === nextCategoryId,
    )
    if (!category) return
    const next = new URLSearchParams(controls.searchParams)
    next.set('categoryId', category.id)
    next.set('type', category.type)
    navigate(`/category-statistics?${next.toString()}`, {
      replace: true,
      state: sourceScrollY === undefined ? undefined : { sourceScrollY },
    })
  }

  return (
    <section aria-labelledby="category-statistics-title" className="insights-page">
      <header className="secondary-page-header">
        <div>
          <button
            aria-label="返回上一页"
            className="back-button back-title-button"
            onClick={() => navigate(-1)}
            type="button"
          >
            <ArrowLeft size={20} aria-hidden="true" />
            <h1 className="page-title" id="category-statistics-title">
              {statistics?.category.name ?? '分类统计'}
            </h1>
          </button>
          <p className="page-subtitle">
            {statistics
              ? categoryDescription(statistics)
              : requestedType === 'income'
                ? '收入分类详情'
                : '支出分类详情'}
          </p>
        </div>
      </header>

      <PeriodSelector controls={controls} />

      {statistics && (
        <label className="category-statistics-picker">
          切换{statistics.category.type === 'income' ? '收入' : '支出'}分类
          <select
            aria-label="切换统计分类"
            onChange={(event) => selectCategory(event.currentTarget.value)}
            value={statistics.category.id}
          >
            {statistics.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {showEmoji ? `${category.icon} ` : ''}
                {categoryOptionLabel(category)}
                {!category.isActive ? '（已停用）' : ''}
              </option>
            ))}
          </select>
        </label>
      )}

      {loadError ? (
        <LoadError
          message={loadError}
          onRetry={() => setRefresh((version) => version + 1)}
        />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">
          正在整理分类统计…
        </div>
      ) : (
        <>
          <section className="card insights-summary category-statistics-summary">
            <div className="insights-summary-main">
              <span className="supporting-text">
                {periodLabel(controls.range)}{statistics.category.type === 'income' ? '收入' : '支出'}
              </span>
              <strong className={`${statistics.category.type}-text`}>
                {statistics.category.type === 'income' ? '+' : '-'}
                {formatMoney(statistics.total)}
              </strong>
            </div>
            <div className="insights-summary-grid">
              <MetricValue label="账单笔数" value={`${statistics.count} 笔`} />
              <ComparisonMetric
                label="占同类总额"
                value={formatPercent(statistics.share)}
              />
            </div>
            <div className="insights-comparison-grid expense-comparison-grid">
              <ComparisonMetric
                label="单笔平均"
                value={
                  statistics.averageAmount === undefined
                    ? '暂无数据'
                    : formatCategoryMoney(
                        statistics.averageAmount,
                        statistics.category.type,
                      )
                }
              />
              <ComparisonMetric
                label="日均金额"
                value={formatCategoryMoney(
                  statistics.dailyAverage,
                  statistics.category.type,
                )}
              />
            </div>
            <div className="insights-comparison-grid expense-comparison-grid">
              <ComparisonMetric
                label="较上期金额"
                value={formatSignedMoney(
                  statistics.total - statistics.previousTotal,
                )}
              />
              <ComparisonMetric
                label="较上期变化"
                value={formatChange(statistics.changeRate)}
              />
            </div>
          </section>

          <SectionHeading
            title="分类趋势"
            detail={`按${trendGranularityLabel(statistics.trendGranularity)}统计`}
          />
          <section className="card analytics-card">
            {statistics.count === 0 ? (
              <EmptyChart text="所选周期暂无该分类记录" />
            ) : (
              <CategoryStatisticsTrend
                statistics={statistics}
                onSelect={(point) =>
                  openBills({
                    type: statistics.category.type,
                    categoryId: statistics.category.id,
                    startDate: point.startDate,
                    endDate: point.endDate,
                  })
                }
              />
            )}
          </section>

          <button
            className="secondary-button category-statistics-bills-button"
            onClick={() =>
              openBills({
                type: statistics.category.type,
                categoryId: statistics.category.id,
                startDate: statistics.period.startDate,
                endDate: statistics.period.endDate,
              })
            }
            type="button"
          >
            查看本周期账单
          </button>
        </>
      )}
    </section>
  )
}

function usePeriodControls(): PeriodControls {
  const [searchParams, setSearchParams] = useSearchParams()
  const searchKey = searchParams.toString()
  const range = parseRange(searchParams.get('range'))
  const defaultStart = `${getCurrentLocalMonth()}-01`
  const defaultEnd = getCurrentLocalDate()
  const [customDraft, setCustomDraft] = useState<{
    searchKey: string
    startDate: string
    endDate: string
  }>()
  const customStartDate =
    customDraft?.searchKey === searchKey
      ? customDraft.startDate
      : searchParams.get('startDate') ?? defaultStart
  const customEndDate =
    customDraft?.searchKey === searchKey
      ? customDraft.endDate
      : searchParams.get('endDate') ?? defaultEnd
  const setCustomStartDate = (value: string) =>
    setCustomDraft({ searchKey, startDate: value, endDate: customEndDate })
  const setCustomEndDate = (value: string) =>
    setCustomDraft({ searchKey, startDate: customStartDate, endDate: value })

  const selectRange = (value: StatisticsRange) => {
    const next = new URLSearchParams(searchParams)
    next.set('range', value)
    setSearchParams(next, { replace: true })
  }
  const applyCustomRange = (_event: FormEvent<HTMLFormElement>) => {
    // No-op kept for interface compatibility
  }
  const start = searchParams.get('startDate')
  const end = searchParams.get('endDate')
  return {
    searchParams,
    range,
    customRange:
      start && end
        ? { startDate: start, endDate: end }
        : undefined,
    customStartDate,
    customEndDate,
    setCustomStartDate,
    setCustomEndDate,
    selectRange,
    applyCustomRange,
  }
}

function PeriodSelector({
  controls,
  options = CALENDAR_PERIOD_OPTIONS,
}: {
  controls: PeriodControls
  options?: Array<{ value: StatisticsRange; label: string }>
}) {
  return (
    <>
      <div className="range-selector" aria-label="统计周期">
        {options.map(({ value, label }) => (
          <button
            aria-pressed={controls.range === value}
            className={`range-chip${controls.range === value ? ' is-active' : ''}`}
            key={value}
            onClick={() => controls.selectRange(value)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
    </>
  )
}

function PageHeader({
  title,
  titleId = 'insights-title',
  subtitle,
  showEmoji,
  onBack,
}: {
  title: string
  titleId?: string
  subtitle: string
  showEmoji: boolean
  onBack?: () => void
}) {
  return (
    <header className="page-header">
      {onBack && (
        <button
          className="back-button back-title-button page-header-back"
          onClick={onBack}
          type="button"
          aria-label="返回"
        >
          <ArrowLeft aria-hidden="true" size={18} />
        </button>
      )}
      <div className="page-header-title-wrap">
        <h1 className="page-title" id={titleId}>{title}</h1>
        <p className="page-subtitle">{subtitle}</p>
      </div>
      {!onBack && (
        <div className="avatar" aria-label="简账个人中心">
          {showEmoji ? '🌿' : <ChartNoAxesCombined aria-hidden="true" />}
        </div>
      )}
    </header>
  )
}

function MonthlyBalanceLineCard({ data }: { data: MonthTrendPoint[] }) {
  const width = 520
  const height = 220
  const paddingLeft = 48
  const paddingRight = 16
  const paddingTop = 20
  const paddingBottom = 36

  const plotW = width - paddingLeft - paddingRight
  const plotH = height - paddingTop - paddingBottom

  // Convert cents → yuan
  const incomeYuan = data.map((d) => d.income / 100)
  const expenseYuan = data.map((d) => d.expense / 100)
  const maxYuan = Math.max(1, ...incomeYuan, ...expenseYuan)
  // Round up to a nice multiple (yuan)
  const niceMax = Math.ceil(maxYuan / 1000) * 1000 || 1000

  const xStep = data.length > 1 ? plotW / (data.length - 1) : plotW
  const xFor = (i: number) => paddingLeft + i * xStep
  const yFor = (yuan: number) =>
    paddingTop + plotH - (yuan / niceMax) * plotH

  const buildPath = (yuans: number[]) =>
    yuans
      .map((a, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(a).toFixed(1)}`)
      .join(' ')

  const incomePath = buildPath(incomeYuan)
  const expensePath = buildPath(expenseYuan)

  // Grid labels: format yuan → 千 / 万
  const gridLines = [0, 0.5, 1]
  const formatTick = (yuan: number) => {
    if (yuan >= 10000) return `${(yuan / 10000).toFixed(1)}万`
    if (yuan >= 1000) return `${(yuan / 1000).toFixed(0)}千`
    return `${Math.round(yuan)}`
  }

  const hasData = data.some((d) => d.income > 0 || d.expense > 0)

  return (
    <section className="card monthly-balance-card" aria-label="月度收支趋势">
      <div className="monthly-balance-header">
        <div className="monthly-balance-title-block">
          <h3 className="monthly-balance-title">月度收支曲线</h3>
          <span className="monthly-balance-tag">近6个月</span>
        </div>
        <div className="monthly-balance-legend">
          <span className="legend-item legend-income">
            <i /> 收入
          </span>
          <span className="legend-item legend-expense">
            <i /> 支出
          </span>
        </div>
      </div>
      {!hasData ? (
        <div className="monthly-balance-empty">还没有足够的月度收支数据</div>
      ) : (
        <div className="monthly-balance-chart-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="monthly-balance-svg"
            role="img"
            aria-label="月度收入与支出折线图"
            preserveAspectRatio="xMidYMid meet"
          >
            {/* grid */}
            {gridLines.map((ratio, idx) => {
              const y = paddingTop + plotH - ratio * plotH
              const yuanValue = niceMax * ratio
              return (
                <g key={`grid-${idx}`}>
                  <line
                    x1={paddingLeft}
                    x2={width - paddingRight}
                    y1={y}
                    y2={y}
                    className="mbc-grid-line"
                  />
                  <text
                    x={paddingLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="mbc-grid-label"
                  >
                    {formatTick(yuanValue)}
                  </text>
                </g>
              )
            })}

            {/* expense line (drawn first, behind) */}
            <path d={expensePath} className="mbc-expense-path" fill="none" />
            {/* income line */}
            <path d={incomePath} className="mbc-income-path" fill="none" />

            {/* dots */}
            {data.map((_d, i) => (
              <g key={`dots-${i}`}>
                <circle cx={xFor(i)} cy={yFor(expenseYuan[i])} r={3.5} className="mbc-expense-dot" />
                <circle cx={xFor(i)} cy={yFor(incomeYuan[i])} r={3.5} className="mbc-income-dot" />
              </g>
            ))}

            {/* x labels */}
            {data.map((d, i) => (
              <text
                key={`xlabel-${i}`}
                x={xFor(i)}
                y={height - paddingBottom + 18}
                textAnchor="middle"
                className="mbc-x-label"
              >
                {d.month.slice(5).replace('-', '')}月
              </text>
            ))}
          </svg>
        </div>
      )}
    </section>
  )
}

function SummaryMetric({
  label,
  amount,
  type,
}: {
  label: string
  amount: number
  type: TransactionType
}) {
  return (
    <div className="summary-metric">
      <span className="supporting-text">{label}</span>
      <strong className={`${type}-text`}>
        {type === 'income' ? '+' : '-'}{formatMoney(amount)}
      </strong>
    </div>
  )
}

function ComparisonMetric({ label, value }: { label: string; value: string }) {
  const isEmpty = value === '暂无数据' || value === '暂无可比较数据'

  return (
    <div className={`comparison-metric${isEmpty ? ' comparison-metric-empty' : ''}`}>
      <span className="supporting-text">{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function SectionHeading({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {detail && <span className="supporting-text">{detail}</span>}
    </div>
  )
}

function ExpenseTrendChart({
  range,
  statistics,
  onSelectCategory,
  onSelectPeriod,
}: {
  range: StatisticsRange
  statistics: OverviewStatistics
  onSelectCategory: (categoryId: string) => void
  onSelectPeriod: (startDate: string, endDate: string) => void
}) {
  let points: Array<ExpenseTrendPoint & { categoryId?: string }>
  if (range === '1-month') {
    points = statistics.dailyExpenseTrend.map(({ date, amount }) => ({
      label: weekdayLabel(date),
      startDate: date,
      endDate: date,
      amount,
    }))
  } else if (range === '3-months' || range === '6-months') {
    points = statistics.weeklyExpenseTrend.map((week) => ({
      label: `${week.startDate.slice(5)}~`,
      startDate: week.startDate,
      endDate: week.endDate,
      amount: week.amount,
    }))
  } else {
    // 12-months, 24-months → monthly trend
    points = statistics.monthlyTrend.map((item) => ({
      label: item.month.slice(2),
      startDate: item.startDate,
      endDate: item.endDate,
      amount: item.expense,
    }))
  }

  if (points.length === 0 || points.every(({ amount }) => amount === 0)) {
    return <EmptyChart text="所选周期暂无支出记录" />
  }

  const maxAmount = Math.max(1, ...points.map(({ amount }) => amount))
  const minimumWidth = points.length * 40
  return (
    <div className="expense-trend-scroll">
      <div
        className="expense-trend-chart"
        style={{ minWidth: `max(100%, ${minimumWidth}px)` }}
      >
        {points.map((point) => (
          <button
            aria-label={`${point.label}支出 -${formatMoney(point.amount)}，查看${
              point.categoryId ? '分类统计' : '账单'
            }`}
            className="expense-trend-point"
            key={`${point.label}-${point.startDate}`}
            onClick={() =>
              point.categoryId
                ? onSelectCategory(point.categoryId)
                : onSelectPeriod(point.startDate, point.endDate)
            }
            type="button"
          >
            <strong>{formatMoney(point.amount)}</strong>
            <span className="expense-trend-track">
              <i
                style={{
                  height: `${Math.max(
                    point.amount > 0 ? 4 : 0,
                    (point.amount / maxAmount) * 100,
                  )}%`,
                }}
              />
            </span>
            <small>{point.label}</small>
          </button>
        ))}
      </div>
      <p className="analytics-caption">
        金额以整数分汇总；点击分类查看统计，点击时间区间查看账单
      </p>
    </div>
  )
}

function weekdayLabel(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const labels = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return labels[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
}

function expenseTrendTitle(range: StatisticsRange): string {
  if (range === '1-month') return '每日支出'
  if (range === '3-months' || range === '6-months') return '每周支出'
  return '每月支出'
}

function CategoryStatisticsTrend({
  statistics,
  onSelect,
}: {
  statistics: CategoryStatistics
  onSelect: (point: CategoryStatistics['trend'][number]) => void
}) {
  const maxAmount = Math.max(1, ...statistics.trend.map(({ amount }) => amount))
  return (
    <div className="category-statistics-trend-scroll">
      <div
        className="category-statistics-trend"
        style={{ minWidth: `max(100%, ${statistics.trend.length * 42}px)` }}
      >
        {statistics.trend.map((point) => (
          <button
            aria-label={`${point.label}，${statistics.category.type === 'income' ? '收入' : '支出'} ${formatCategoryMoney(point.amount, statistics.category.type)}，查看账单`}
            className="category-statistics-trend-point"
            key={`${point.startDate}-${point.endDate}`}
            onClick={() => onSelect(point)}
            type="button"
          >
            <strong>
              {formatCategoryMoney(point.amount, statistics.category.type)}
            </strong>
            <span className="category-statistics-trend-track">
              <i
                className={`${statistics.category.type}-fill`}
                style={{
                  height: `${Math.max(point.amount > 0 ? 4 : 0, (point.amount / maxAmount) * 100)}%`,
                }}
              />
            </span>
            <small>{point.label}</small>
          </button>
        ))}
      </div>
      <p className="analytics-caption">金额以整数分汇总；点击柱形查看对应账单</p>
    </div>
  )
}

const incomeGroupMeta: ReadonlyArray<{
  group: IncomeCategoryGroup
  label: string
  emoji: string
}> = [
  { group: 'basic', label: '基础收入', emoji: '💼' },
  { group: 'wechat', label: '公众号', emoji: '📣' },
  { group: 'zhihu', label: '知乎平台', emoji: '✒️' },
  { group: 'other', label: '其他收入', emoji: '🧩' },
]

function groupLabel(group: 'all' | IncomeCategoryGroup): string {
  if (group === 'all') return '全部'
  return incomeGroupMeta.find((m) => m.group === group)?.label ?? group
}

function IncomeGroupSelector({
  selected,
  onChange,
}: {
  selected: 'all' | IncomeCategoryGroup
  onChange: (group: 'all' | IncomeCategoryGroup) => void
}) {
  return (
    <div className="income-group-selector">
      <button
        aria-pressed={selected === 'all'}
        className={`income-group-chip${selected === 'all' ? ' is-selected' : ''}`}
        onClick={() => onChange('all')}
        type="button"
      >
        全部
      </button>
      {incomeGroupMeta.map(({ group, label, emoji }) => (
        <button
          aria-pressed={selected === group}
          className={`income-group-chip${selected === group ? ' is-selected' : ''}`}
          key={group}
          onClick={() => onChange(group)}
          type="button"
        >
          <span aria-hidden="true">{emoji}</span>
          {label}
        </button>
      ))}
    </div>
  )
}

function IncomeStatisticsChart({
  series,
  onSelect,
}: {
  series: StatisticsGroup[]
  onSelect: (group: StatisticsGroup) => void
}) {
  if (series.length === 0) {
    return (
      <section className="card analytics-card" aria-live="polite">
        <p className="empty-text">所选周期暂无收入数据</p>
      </section>
    )
  }
  // 对数刻度压缩极端差距，避免小金额柱子贴底线
  const maxAmount = Math.max(...series.map((s) => s.amount))
  const minAmount = Math.min(...series.filter((s) => s.amount > 0).map((s) => s.amount)) || 1
  const logMax = Math.log10(Math.max(maxAmount, 10))
  const logMin = Math.log10(Math.max(minAmount, 1))
  const logSpan = Math.max(logMax - logMin, 0.3)

  const computeHeight = (amount: number): number => {
    if (amount <= 0) return 4
    const logVal = Math.log10(Math.max(amount, 1))
    const raw = ((logVal - logMin) / logSpan) * 100
    return Math.max(4, Math.min(100, raw)) // 保底 4% 不贴底
  }

  return (
    <section className="card analytics-card">
      <div className="income-stat-chart">
        {series.map((item) => {
          const heightPct = computeHeight(item.amount)
          return (
            <button
              className="income-stat-bar"
              key={item.id}
              onClick={() => onSelect(item)}
              type="button"
              aria-label={`${item.name}：${formatMoney(item.amount)}`}
            >
              <span className="income-stat-bar-value">+{formatMoney(item.amount)}</span>
              <span className="income-stat-bar-track">
                <span
                  className="income-stat-bar-fill"
                  style={{ height: `${heightPct}%` }}
                />
              </span>
              <span className="income-stat-bar-label">
                <span aria-hidden="true">{item.icon}</span>
                {item.name}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function CategoryStatisticsSelector({
  categories,
  type,
  onSelect,
}: {
  categories: CategoryStatistics['categories']
  type: TransactionType
  onSelect: (categoryId: string) => void
}) {
  return (
    <label className="category-statistics-picker category-statistics-quick-picker">
      选择分类查看详细统计
      <select
        aria-label={`选择${type === 'income' ? '收入' : '支出'}分类查看统计`}
        onChange={(event) => {
          if (event.currentTarget.value) onSelect(event.currentTarget.value)
        }}
        value=""
      >
        <option value="">选择分类</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {categoryOptionLabel(category)}
            {!category.isActive ? '（已停用）' : ''}
          </option>
        ))}
      </select>
    </label>
  )
}

function BreakdownList({
  title,
  groups,
  color,
  emptyText,
  onSelect,
}: {
  title?: string
  groups: StatisticsGroup[]
  color: 'income' | 'expense'
  emptyText: string
  onSelect: (group: StatisticsGroup) => void
}) {
  return (
    <div className="breakdown-list">
      {title && <h3>{title}</h3>}
      {groups.length === 0 ? (
        <p className="analytics-empty">{emptyText}</p>
      ) : (
        groups.map((group) => (
          <button
            aria-label={`${group.name}，${formatMoney(group.amount)}，${formatPercent(group.share)}，查看账单`}
            className="breakdown-row"
            key={group.id}
            onClick={() => onSelect(group)}
            type="button"
          >
            <span className="breakdown-icon" aria-hidden="true">{group.icon}</span>
            <span className="breakdown-content">
              <span className="breakdown-label">
                <strong>{group.name}</strong>
                <small>
                  {group.count} 笔 · {formatPercent(group.share)}
                  {group.hasComparison
                    ? ` · 较上期 ${formatChange(group.changeRate)}`
                    : ''}
                </small>
              </span>
              <i className="breakdown-bar-track">
                <b className={`${color}-fill`} style={{ width: `${group.share ?? 0}%` }} />
              </i>
            </span>
            <strong className={`${color}-text`}>
              {color === 'income' ? '+' : '-'}{formatMoney(group.amount)}
            </strong>
          </button>
        ))
      )}
    </div>
  )
}

function SideIncomeTrend({
  statistics,
  onSelect,
}: {
  statistics: SideIncomeStatistics
  onSelect: (point: SideIncomeStatistics['monthlyTrend'][number]) => void
}) {
  const maxAmount = Math.max(1, ...statistics.monthlyTrend.map(({ amount }) => amount))
  if (statistics.monthlyTrend.every(({ amount }) => amount === 0)) {
    return <EmptyChart text="所选周期暂无副业收入" />
  }
  return (
    <div className="month-trend-scroll">
      <div className="month-trend-chart side-month-trend-chart">
        {statistics.monthlyTrend.map((point) => (
          <button
            aria-label={`${point.month}副业收入 +${formatMoney(point.amount)}，查看账单`}
            className="side-month-column"
            key={point.month}
            onClick={() => onSelect(point)}
            type="button"
          >
            <span className="side-month-bar-track">
              {statistics.sources.map(({ source }) => {
                const amount = point.sources[source.id] ?? 0
                return (
                  <i
                    className={sourceColorClass(source.id)}
                    key={source.id}
                    style={{ height: `${(amount / maxAmount) * 100}%` }}
                  />
                )
              })}
            </span>
            <small>{point.month.slice(2)}</small>
          </button>
        ))}
      </div>
    </div>
  )
}

export function IncomeTargetPanel({
  type,
  title,
  onChanged,
}: {
  type: IncomeTargetType
  title: string
  onChanged?: () => void
}) {
  const currentMonth = getCurrentLocalMonth()
  const [month, setMonth] = useState(currentMonth)
  const [progress, setProgress] = useState<IncomeTargetProgress>()
  const [history, setHistory] = useState<IncomeTargetHistoryItem[]>([])
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [saving, setSaving] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([
      getIncomeTargetProgress(month, type),
      getIncomeTargetHistory(type),
    ])
      .then(([nextProgress, nextHistory]) => {
        if (active) {
          setProgress(nextProgress)
          setHistory(nextHistory)
          setAmount(
            nextProgress.targetAmount === undefined
              ? ''
              : centsToInput(nextProgress.targetAmount),
          )
          setError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : '目标数据读取失败')
        }
      })
    return () => {
      active = false
    }
  }, [month, type, refresh])

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    const cents = parseTargetAmount(amount)
    if (cents === undefined) {
      setError('请输入有效金额，最多保留两位小数')
      return
    }
    setSaving(true)
    try {
      await setIncomeTarget(month, type, cents)
      setNotice(cents === 0 ? '已移除该月单独目标，仍会沿用更早目标' : '目标已保存')
      setRefresh((version) => version + 1)
      onChanged?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存目标失败')
    } finally {
      setSaving(false)
    }
  }

  const activeProgress = progress?.month === month ? progress : undefined
  const rate = activeProgress?.completionRate

  return (
    <section className="card target-card" aria-label={title}>
      <div className="target-card-heading">
        <div>
          <h3>{title}</h3>
          <p className="supporting-text">
            {type === 'side' ? '公众号、知乎平台及其他已指定渠道的收入' : '全部收入，包含基础收入与副业收入'}
          </p>
        </div>
        <button
          aria-controls={`income-target-details-${type}`}
          aria-expanded={detailsOpen}
          className="text-button"
          onClick={() => setDetailsOpen((open) => !open)}
          type="button"
        >
          {detailsOpen ? '收起' : '管理'}
        </button>
      </div>

      <div className="target-progress">
        <div className="target-progress-label">
          <span>{month} 完成</span>
          <strong>+{formatMoney(activeProgress?.actualAmount ?? 0)}</strong>
        </div>
        {activeProgress?.targetAmount === undefined ? (
          <p className="target-not-set">未设置目标</p>
        ) : (
          <>
            <div
              aria-label={`目标完成率 ${rate?.toFixed(2) ?? '0.00'}%`}
              className="target-progress-track"
              role="progressbar"
              aria-valuenow={Math.min(rate ?? 0, 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <i style={{ width: `${Math.min(rate ?? 0, 100)}%` }} />
            </div>
            <div className="target-progress-label">
              <span>目标 {formatMoney(activeProgress.targetAmount)}</span>
              <strong className={rate !== undefined && rate >= 100 ? 'income-text' : ''}>
                {formatPercent(rate)}
              </strong>
            </div>
            {activeProgress.isInherited && (
              <p className="analytics-caption">
                沿用 {activeProgress.target?.month} 设置的目标；完成率超过 100% 时按实际值展示。
              </p>
            )}
          </>
        )}
      </div>

      {error && <p className="insights-error" role="alert">{error}</p>}
      {notice && <p className="target-notice" role="status">{notice}</p>}
      <div
        className="target-details"
        hidden={!detailsOpen}
        id={`income-target-details-${type}`}
      >
        <label className="target-month-label">
          目标月份
          <input
            aria-label="目标月份"
            onChange={(event) => setMonth(event.target.value)}
            required
            type="month"
            value={month}
          />
        </label>
        <form className="target-form" onSubmit={save}>
          <label>
            目标金额（元）
            <input
              aria-label="目标金额（元）"
              inputMode="decimal"
              onChange={(event) => setAmount(event.target.value)}
              placeholder="留空或输入 0 可移除本月设置"
              value={amount}
            />
          </label>
          <button className="secondary-button" disabled={saving} type="submit">
            {saving ? '保存中…' : '保存目标'}
          </button>
        </form>
        {history.length > 0 && (
          <div className="target-history">
            <h4>最近目标与完成情况</h4>
            {history.map((item) => (
              <button
                aria-current={month === item.month ? 'date' : undefined}
                className={`target-history-row${month === item.month ? ' is-selected' : ''}`}
                key={item.month}
                onClick={() => setMonth(item.month)}
                type="button"
              >
                <span>{item.month}</span>
                <span>{item.targetAmount === undefined ? '未设置目标' : formatMoney(item.targetAmount)}</span>
                <strong>+{formatMoney(item.actualAmount)}</strong>
                <span>{formatPercent(item.completionRate)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function MetricValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="channel-metric">
      <span className="supporting-text">{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function EmptyChart({ text }: { text: string }) {
  return <p className="analytics-empty">{text}</p>
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="insights-load-error" role="alert">
      <p>统计加载失败：{message}</p>
      <button className="secondary-button" onClick={onRetry} type="button">
        重试
      </button>
    </div>
  )
}

interface BillNavigationFilters {
  type?: TransactionType
  categoryId?: string
  sourceId?: string
  startDate?: string
  endDate?: string
}

function navigateToBills(
  navigate: ReturnType<typeof useNavigate>,
  pathname: string,
  search: string,
  filters: BillNavigationFilters,
) {
  const params = new URLSearchParams()
  params.set('from', `${pathname}${search}`)
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value)
  }
  navigate(`/bills?${params.toString()}`, {
    state: { sourceScrollY: window.scrollY },
  })
}

function navigateToCategoryStatistics(
  navigate: ReturnType<typeof useNavigate>,
  pathname: string,
  search: string,
  categoryId: string,
  type: TransactionType,
) {
  const current = new URLSearchParams(search)
  const params = new URLSearchParams({
    categoryId,
    type,
    range: current.get('range') ?? '1-month',
  })
  for (const key of ['startDate', 'endDate']) {
    const value = current.get(key)
    if (value) params.set(key, value)
  }
  params.set('from', `${pathname}${search}`)
  navigate(`/category-statistics?${params.toString()}`, {
    state: { sourceScrollY: window.scrollY },
  })
}

function parseRange(value: string | null): StatisticsRange {
  const valid: StatisticsRange[] = [
    'day', 'week', 'month', 'year', 'custom',
    '1-month', '3-months', '6-months', '12-months', '24-months',
  ]
  if (value && valid.includes(value as StatisticsRange)) return value as StatisticsRange
  return 'month'
}

function periodLabel(range: StatisticsRange): string {
  return (
    CALENDAR_PERIOD_OPTIONS.find((o) => o.value === range)?.label ??
    INSIGHT_PERIOD_OPTIONS.find((o) => o.value === range)?.label ??
    '本月'
  )
}

function trendGranularityLabel(
  granularity: CategoryStatistics['trendGranularity'],
): string {
  if (granularity === 'month') return '月'
  if (granularity === 'week') return '周'
  return '日'
}

function categoryDescription(statistics: CategoryStatistics): string {
  if (statistics.category.type === 'expense') return '支出分类详情'
  const group = incomeCategoryGroupLabels[
    statistics.category.incomeGroup ?? 'other'
  ]
  return `${group} · ${statistics.sourceName ?? '适用全部渠道'}`
}

function categoryOptionLabel(
  category: CategoryStatistics['category'],
): string {
  if (category.type !== 'income') return category.name
  const group =
    incomeCategoryGroupLabels[category.incomeGroup ?? 'other']
  return `${category.name} · ${group}`
}

function formatMoney(cents: number): string {
  return `¥${(cents / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatCategoryMoney(
  amount: number,
  type: TransactionType,
): string {
  return `${type === 'income' ? '+' : '-'}${formatMoney(amount)}`
}

function formatSignedMoney(cents: number): string {
  const sign = cents >= 0 ? '+' : '-'
  return `${sign}${formatMoney(Math.abs(cents))}`
}

function formatPercent(value: number | undefined): string {
  return value === undefined ? '暂无可比较数据' : `${value.toFixed(2)}%`
}

function formatChange(value: number | undefined): string {
  if (value === undefined) return '暂无可比较数据'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2)
}

function parseTargetAmount(value: string): number | undefined {
  const normalized = value.trim()
  if (!normalized) return 0
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(normalized)) {
    return undefined
  }
  const [yuanPart, centsPart = ''] = normalized.split('.')
  const amount = Number(yuanPart || '0') * 100 + Number(centsPart.padEnd(2, '0'))
  return Number.isSafeInteger(amount) ? amount : undefined
}

function sourceColorClass(sourceId: string): string {
  if (sourceId === 'wechat') return 'source-wechat'
  if (sourceId === 'zhihu') return 'source-zhihu'
  return 'source-other'
}

export function IncomeAnalysisPage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const [statistics, setStatistics] = useState<OverviewStatistics>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    getOverviewStatistics('1-month')
      .then((result) => {
        if (active) {
          setStatistics(result)
          setLoadError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setStatistics(undefined)
          setLoadError(cause instanceof Error ? cause.message : '收入统计读取失败')
        }
      })
    return () => {
      active = false
    }
  }, [refresh])

  const totalIncome = statistics?.income ?? 0
  const highestMonth = statistics?.highestIncomeMonth

  // Build 4 fixed channel groups by aggregating incomeCategories via incomeGroup
  const INCOME_GROUPS: Array<{
    key: 'basic' | 'wechat' | 'zhihu' | 'other'
    name: string
    icon: string
    color: string
  }> = [
    { key: 'basic', name: '基础收入', icon: '💼', color: '#10b981' },
    { key: 'wechat', name: '公众号', icon: '📣', color: '#15803D' },
    { key: 'zhihu', name: '知乎平台', icon: '✒️', color: '#2563EB' },
    { key: 'other', name: '其他收入', icon: '🧩', color: '#6B7280' },
  ]

  const groupTotals = new Map<string, number>()
  if (statistics) {
    const groupById = new Map<string, string>()
    for (const cat of statistics.incomeCategoryOptions) {
      if (cat.incomeGroup) groupById.set(cat.id, cat.incomeGroup)
    }
    for (const c of statistics.incomeCategories) {
      const g = groupById.get(c.id) ?? 'other'
      groupTotals.set(g, (groupTotals.get(g) ?? 0) + c.amount)
    }
  }

  const channelGroups = INCOME_GROUPS.map((g) => ({
    ...g,
    amount: groupTotals.get(g.key) ?? 0,
  }))

  const donutTotal = Math.max(1, channelGroups.reduce((s, g) => s + g.amount, 0))

  const donutData = channelGroups.map((g) => ({
    label: g.name,
    value: g.amount,
    icon: g.icon,
    color: g.color,
  }))

  return (
    <section className="insights-page insights-container">
      <PageHeader
        title="收入分析"
        subtitle="本月总收入"
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />
      {loadError ? (
        <LoadError message={loadError} onRetry={() => setRefresh((v) => v + 1)} />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">正在整理收入…</div>
      ) : (
        <>
          {/* 本月收入总额 */}
          <section className="card income-total-card">
            <span className="supporting-text">本月收入总额</span>
            <strong className="income-total-amount">{formatMoney(totalIncome)}</strong>
            {highestMonth && statistics && (
              <span className="income-total-sub">
                最高月份：{highestMonth.month.slice(5)}月 · 年度累计 {formatMoney(statistics.yearToDateIncome)}
              </span>
            )}
          </section>

          {/* 收入渠道占比 */}
          <section className="card income-chart-card">
            <h3 className="income-chart-title">收入渠道占比</h3>
            <div className="income-donut-wrap">
              <IncomeDonutChart
                data={donutData}
                centerLabel="本月收入"
                centerValue={formatMoney(totalIncome)}
              />
              <ul className="income-donut-legend">
                {channelGroups.map((g) => (
                  <li key={g.key} className="income-donut-legend-item">
                    <span className="legend-dot" style={{ background: g.color }} />
                    <span className="legend-text">
                      {showEmoji ? `${g.icon} ` : ''}
                      {g.name}
                    </span>
                    <span className="legend-share">
                      {g.amount > 0
                        ? `${((g.amount / donutTotal) * 100).toFixed(2)}%`
                        : '0%'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* 收入渠道统计 */}
          <section className="card income-source-card">
            <h3 className="income-chart-title">收入渠道统计</h3>
            <ul className="income-source-list">
              {channelGroups.map((g) => (
                <li key={g.key} className="income-source-item">
                  <span
                    className="income-source-icon"
                    style={{ background: `${g.color}20` }}
                  >
                    {showEmoji ? g.icon : '💰'}
                  </span>
                  <span className="income-source-name">{g.name}</span>
                  <span className="income-source-amount">{formatMoney(g.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </section>
  )
}

const DONUT_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#6366f1',
]

function IncomeDonutChart({
  data,
  centerLabel,
  centerValue,
}: {
  data: Array<{ label: string; value: number; icon?: string; color?: string }>
  centerLabel: string
  centerValue: string
}) {
  const size = 160
  const strokeWidth = 22
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius

  const total = Math.max(1, data.reduce((s, d) => s + d.value, 0))
  let cumulative = 0

  return (
    <div className="income-donut">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut-svg">
        {data.map((d, i) => {
          const share = d.value / total
          const dashArray = `${share * circumference} ${circumference}`
          const dashOffset = -cumulative
          cumulative += share * circumference
          return (
            <circle
              key={d.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={d.color ?? DONUT_COLORS[i % DONUT_COLORS.length]}
              strokeWidth={strokeWidth}
              strokeDasharray={dashArray}
              strokeDashoffset={dashOffset}
              strokeLinecap="butt"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          )
        })}
        <text x={size / 2} y={size / 2 - 6} textAnchor="middle" className="donut-center-value">
          {centerValue}
        </text>
        <text x={size / 2} y={size / 2 + 14} textAnchor="middle" className="donut-center-label">
          {centerLabel}
        </text>
      </svg>
    </div>
  )
}

export function ExpenseAnalysisPage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const [statistics, setStatistics] = useState<OverviewStatistics>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    getOverviewStatistics('1-month')
      .then((result) => {
        if (active) {
          setStatistics(result)
          setLoadError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setStatistics(undefined)
          setLoadError(cause instanceof Error ? cause.message : '支出统计读取失败')
        }
      })
    return () => {
      active = false
    }
  }, [refresh])

  const expense = statistics?.expense ?? 0
  const expenseCount = statistics?.expenseCount ?? 0
  const avgDaily = statistics?.averageDailyExpense ?? 0
  const highestAmount = statistics?.highestExpense?.amount ?? 0
  const topCategories = [...(statistics?.expenseCategories ?? [])]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6)
  const maxCatAmount = Math.max(1, ...topCategories.map((c) => c.amount))
  const dailyPoints = statistics?.dailyExpenseTrend ?? []

  return (
    <section className="insights-page insights-container">
      <PageHeader
        title="支出分析"
        subtitle="本月总支出"
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />
      {loadError ? (
        <LoadError message={loadError} onRetry={() => setRefresh((v) => v + 1)} />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">正在整理支出…</div>
      ) : (
        <>
          {/* 本月支出总额 */}
          <section className="card expense-total-card">
            <div className="expense-total-left">
              <span className="supporting-text">本月支出</span>
              <strong className="expense-total-amount">{formatMoney(expense)}</strong>
              <span className="expense-total-sub">笔数 {expenseCount}</span>
            </div>
            <div className="expense-total-right">
              <span className="supporting-text">日均</span>
              <strong className="expense-total-sub-strong">{formatMoney(avgDaily)}</strong>
              <span className="expense-total-sub">
                单笔最高 {highestAmount > 0 ? formatMoney(highestAmount) : '暂无数据'}
              </span>
            </div>
          </section>

          {/* 分类金额排名 */}
          <section className="card expense-rank-card">
            <h3 className="income-chart-title">分类金额排名</h3>
            {topCategories.length === 0 ? (
              <p className="analytics-empty">暂无支出分类数据</p>
            ) : (
              <ul className="expense-rank-list">
                {topCategories.map((c) => (
                  <li key={c.id} className="expense-rank-item">
                    <span className="expense-rank-icon">
                      {showEmoji && c.icon ? c.icon : '💰'}
                    </span>
                    <div className="expense-rank-bar-wrap">
                      <div
                        className="expense-rank-bar"
                        style={{ width: `${Math.max(4, (c.amount / maxCatAmount) * 100)}%` }}
                      />
                    </div>
                    <span className="expense-rank-name">{c.name}</span>
                    <span className="expense-rank-amount">{formatMoney(c.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 每日支出趋势 */}
          <section className="card expense-daily-card">
            <h3 className="income-chart-title">每日支出趋势</h3>
            {dailyPoints.length === 0 ? (
              <p className="analytics-empty">暂无每日支出数据</p>
            ) : (
              <DailyExpenseBarChart data={dailyPoints} />
            )}
          </section>
        </>
      )}
    </section>
  )
}

function DailyExpenseBarChart({
  data,
}: {
  data: Array<{ date: string; amount: number }>
}) {
  const width = 480
  const height = 160
  const paddingLeft = 36
  const paddingRight = 12
  const paddingTop = 12
  const paddingBottom = 28

  const plotW = width - paddingLeft - paddingRight
  const plotH = height - paddingTop - paddingBottom

  const amounts = data.map((d) => d.amount)
  const maxAmount = Math.max(1, ...amounts)
  const niceMax = Math.ceil(maxAmount / 500) * 500 || 500

  const barGap = 3
  const barWidth = data.length > 0 ? Math.max(4, (plotW - (data.length - 1) * barGap) / data.length) : 16

  const formatTick = (v: number) => {
    if (v >= 1000) return `${(v / 1000).toFixed(0)}k`
    return `${Math.round(v)}`
  }

  // Show every Nth x label when too many
  const labelStep = data.length > 15 ? 3 : data.length > 10 ? 2 : 1

  return (
    <div className="expense-daily-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="expense-daily-svg" preserveAspectRatio="xMidYMid meet">
        {/* Grid lines + y labels (3) */}
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = paddingTop + plotH - ratio * plotH
          const amount = niceMax * ratio
          return (
            <g key={`g-${idx}`}>
              <line
                x1={paddingLeft}
                x2={width - paddingRight}
                y1={y}
                y2={y}
                stroke="var(--border-color, #e5e7eb)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <text
                x={paddingLeft - 6}
                y={y + 4}
                textAnchor="end"
                className="mbc-grid-label"
              >
                {formatTick(amount)}
              </text>
            </g>
          )
        })}

        {/* Bars */}
        {data.map((d, i) => {
          const barHeight = (d.amount / niceMax) * plotH
          const x = paddingLeft + i * (barWidth + barGap)
          const y = paddingTop + plotH - barHeight
          return (
            <rect
              key={d.date}
              x={x}
              y={y}
              width={barWidth}
              height={Math.max(1, barHeight)}
              className="expense-daily-bar"
              rx={2}
            />
          )
        })}

        {/* X labels */}
        {data.map((d, i) => {
          if (i % labelStep !== 0 && i !== data.length - 1) return null
          const x = paddingLeft + i * (barWidth + barGap) + barWidth / 2
          return (
            <text
              key={`xl-${d.date}`}
              x={x}
              y={height - paddingBottom + 16}
              textAnchor="middle"
              className="mbc-x-label"
            >
              {d.date.slice(5)}
            </text>
          )
        })}
      </svg>
    </div>
  )
}

const SIDE_INCOME_CHANNELS = [
  { group: 'wechat' as const, name: '公众号', color: '#15803D' },
  { group: 'zhihu' as const, name: '知乎平台', color: '#2563EB' },
  { group: 'other' as const, name: '其他收入', color: '#6B7280' },
] as const

type SideIncomeGroup = 'wechat' | 'zhihu' | 'other'

// sourceId → incomeGroup mapping (loose-match for legacy IDs)
function mapSourceToSideGroup(id: string): SideIncomeGroup {
  const lower = id.toLowerCase()
  if (lower.includes('zhihu')) return 'zhihu'
  if (lower.includes('wechat') || lower.includes('gongzhong')) return 'wechat'
  return 'other'
}

export function SideIncomeAnalysisPage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  // 本月数据（日历周期 'month'）— 用于卡片 + 收入结构
  const [monthStats, setMonthStats] = useState<SideIncomeStatistics>()
  // 6个月数据（滚动周期 '6-months'）— 用于趋势图
  const [trendStats, setTrendStats] = useState<SideIncomeStatistics>()
  const [targetProgress, setTargetProgress] = useState<IncomeTargetProgress>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([
      getSideIncomeStatistics('month'),
      getSideIncomeStatistics('6-months'),
      getIncomeTargetProgress(getCurrentLocalMonth(), 'side'),
    ])
      .then(([monthData, trendData, progress]) => {
        if (active) {
          setMonthStats(monthData)
          setTrendStats(trendData)
          setTargetProgress(progress)
          setLoadError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setLoadError(cause instanceof Error ? cause.message : '副业统计读取失败')
        }
      })
    return () => {
      active = false
    }
  }, [refresh])

  // ===== 本月 incomeGroups → 提取副业三渠道 =====
  const monthIncomeGroups = monthStats?.incomeGroups ?? []
  // 副业三渠道 = wechat + zhihu + other
  const totalSideIncome = monthIncomeGroups
    .filter((g) => SIDE_INCOME_CHANNELS.some((c) => c.group === g.id))
    .reduce((s, g) => s + g.amount, 0)

  const channelAmounts = SIDE_INCOME_CHANNELS.map((ch) => {
    const g = monthIncomeGroups.find((g) => g.id === ch.group)
    return { ...ch, amount: g?.amount ?? 0 }
  })

  // ===== 6个月 monthlyTrend → 按 incomeGroup 聚合 =====
  const rawMonthlyTrend = trendStats?.monthlyTrend ?? []
  const trendByGroup = rawMonthlyTrend.map((m) => {
    const byGroup: Record<SideIncomeGroup, number> = { wechat: 0, zhihu: 0, other: 0 }
    for (const [sid, amt] of Object.entries(m.sources)) {
      byGroup[mapSourceToSideGroup(sid)] += amt
    }
    return { month: m.month, ...byGroup }
  })

  // ===== 计算本月 vs 上月 副业收入变化率（严格按 incomeGroup）=====
  let monthChangeRate: number | undefined
  if (trendByGroup.length >= 2) {
    const thisMonth = trendByGroup[trendByGroup.length - 1]
    const lastMonth = trendByGroup[trendByGroup.length - 2]
    const thisTotal = thisMonth.wechat + thisMonth.zhihu + thisMonth.other
    const lastTotal = lastMonth.wechat + lastMonth.zhihu + lastMonth.other
    if (lastTotal > 0) {
      monthChangeRate = (thisTotal - lastTotal) / lastTotal
    } else if (thisTotal > 0) {
      monthChangeRate = 1 // 上月为0，本月有收入 → +100%
    }
  }

  // ===== 月度目标 =====
  const targetAmount = targetProgress?.targetAmount ?? 0
  const targetRate = targetProgress?.completionRate ?? 0

  return (
    <section className="insights-page insights-container">
      <PageHeader
        title="副业收入分析"
        subtitle="按交易日月份统计"
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />
      {loadError ? (
        <LoadError message={loadError} onRetry={() => setRefresh((v) => v + 1)} />
      ) : !monthStats || !trendStats ? (
        <div className="card insights-loading" aria-live="polite">正在整理副业收入…</div>
      ) : (
        <>
          {/* 本月副业收入：公众号 + 知乎 + 其他 三项之和 */}
          <section className="card side-total-card">
            <span className="supporting-text">本月副业收入</span>
            <strong className="side-total-amount">{formatMoney(totalSideIncome)}</strong>
            <div className="side-source-row">
              {channelAmounts.map((c) => (
                <span key={c.group} className="side-source-chip">
                  {c.name} {formatMoney(c.amount)}
                </span>
              ))}
            </div>
            {monthChangeRate != null && (
              <span className={`side-change ${monthChangeRate >= 0 ? 'is-up' : 'is-down'}`}>
                较上月 {monthChangeRate >= 0 ? '+' : ''}
                {(monthChangeRate * 100).toFixed(2)}%
              </span>
            )}
          </section>

          {/* 三渠道收入趋势（近6个月） */}
          <section className="card side-trend-card">
            <div className="side-trend-header">
              <h3 className="income-chart-title">三渠道收入趋势</h3>
              <span className="side-trend-range">近6个月</span>
            </div>
            <SideTrendLineChart3
              data={trendByGroup}
              channels={SIDE_INCOME_CHANNELS}
            />
          </section>

          {/* 收入结构 — 三个渠道 */}
          <section className="card side-structure-card">
            <h3 className="income-chart-title">收入结构</h3>
            {channelAmounts.every((c) => c.amount === 0) ? (
              <p className="analytics-empty">暂无收入结构数据</p>
            ) : (
              <div className="income-donut-wrap">
                <IncomeDonutChart
                  data={channelAmounts.map((c) => ({
                    label: c.name,
                    value: c.amount,
                    icon: undefined,
                    color: c.color,
                  }))}
                  centerLabel="本月副业"
                  centerValue={formatMoney(totalSideIncome)}
                />
                <ul className="income-donut-legend">
                  {channelAmounts.map((c) => (
                    <li key={c.group} className="income-donut-legend-item">
                      <span className="legend-dot" style={{ background: c.color }} />
                      <span className="legend-text">{c.name}</span>
                      <span className="legend-share">
                        {totalSideIncome > 0
                          ? `${((c.amount / totalSideIncome) * 100).toFixed(2)}%`
                          : '0%'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 月度目标 */}
          {targetAmount > 0 && (
            <section className="card side-target-card">
              <div className="side-target-row">
                <span className="side-target-label">月度目标 {formatMoney(targetAmount)}</span>
                <span className="side-target-rate">{(targetRate * 100).toFixed(2)}%</span>
              </div>
              <div className="side-target-bar-wrap">
                <div
                  className="side-target-bar"
                  style={{ width: `${Math.min(100, (targetRate ?? 0) * 100)}%` }}
                />
              </div>
            </section>
          )}
        </>
      )}
    </section>
  )
}

function SideTrendLineChart3({
  data,
  channels,
}: {
  data: Array<{ month: string; wechat: number; zhihu: number; other: number }>
  channels: ReadonlyArray<{ group: 'wechat' | 'zhihu' | 'other'; name: string; color: string }>
}) {
  const width = 480
  const height = 180
  const paddingLeft = 40
  const paddingRight = 16
  const paddingTop = 20
  const paddingBottom = 28
  const plotW = width - paddingLeft - paddingRight
  const plotH = height - paddingTop - paddingBottom

  // Build per-channel point arrays (yuan)
  const channelPoints = channels.map((ch) => ({
    ...ch,
    points: data.map((d) => d[ch.group] / 100),
  }))

  const allValues = channelPoints.flatMap((c) => c.points)
  const maxVal = Math.max(1, ...allValues)
  const niceMax = Math.ceil(maxVal / 500) * 500 || 500

  const xStep = data.length > 1 ? plotW / (data.length - 1) : plotW / 2

  const toXY = (i: number, v: number) => ({
    x: paddingLeft + i * xStep,
    y: paddingTop + plotH - (v / niceMax) * plotH,
  })

  const buildPath = (values: number[]) =>
    values
      .map((v, i) => {
        const { x, y } = toXY(i, v)
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')

  const formatTick = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${Math.round(v)}`)

  // Linestyles: 0=solid, 1=dashed, 2=dotted
  const dashArrays = ['', '6 4', '2 3']

  return (
    <div className="side-trend-wrap">
      {/* Legend */}
      <div className="side-trend-legend">
        {channelPoints.map((ch, idx) => (
          <span key={ch.group} className="side-trend-legend-item">
            <span
              className={`side-trend-line-${idx === 0 ? 'solid' : idx === 1 ? 'dash' : 'dot'}`}
              style={{ background: ch.color, color: ch.color }}
            />
            {ch.name}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="side-trend-svg" preserveAspectRatio="xMidYMid meet">
        {/* Grid */}
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = paddingTop + plotH - ratio * plotH
          return (
            <g key={`g-${idx}`}>
              <line
                x1={paddingLeft}
                x2={width - paddingRight}
                y1={y}
                y2={y}
                stroke="var(--border-color, #e5e7eb)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <text x={paddingLeft - 6} y={y + 4} textAnchor="end" className="mbc-grid-label">
                {formatTick(niceMax * ratio)}
              </text>
            </g>
          )
        })}

        {/* Channel lines */}
        {channelPoints.map((ch, ci) =>
          ch.points.some((v) => v > 0) ? (
            <g key={ch.group}>
              <path
                d={buildPath(ch.points)}
                fill="none"
                stroke={ch.color}
                strokeWidth={2.5}
                strokeDasharray={dashArrays[ci] || ''}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {ch.points.map((v, i) => {
                if (v <= 0) return null
                const { x, y } = toXY(i, v)
                return <circle key={`${ch.group}-${i}`} cx={x} cy={y} r={3} fill={ch.color} />
              })}
            </g>
          ) : null,
        )}

        {/* X labels */}
        {data.map((d, i) => {
          if (i % 2 !== 0 && i !== data.length - 1) return null
          const { x } = toXY(i, 0)
          return (
            <text
              key={`xl-${d.month}`}
              x={x}
              y={height - paddingBottom + 16}
              textAnchor="middle"
              className="mbc-x-label"
            >
              {d.month.slice(5)}月
            </text>
          )
        })}
      </svg>
    </div>
  )
}
