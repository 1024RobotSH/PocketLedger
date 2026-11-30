import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  CircleDollarSign,
  Repeat2,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type {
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
  getOverviewStatistics,
  getSideIncomeStatistics,
  setIncomeTarget,
  type IncomeTargetHistoryItem,
  type IncomeTargetProgress,
  type MonthTrendPoint,
  type OverviewStatistics,
  type SideIncomeStatistics,
  type StatisticsGroup,
  type StatisticsRange,
  type WeekTrendPoint,
} from '../services/statisticsService'
import {
  getConsumptionInsights,
  getExpenseCategoryTrend,
  type CategoryExpenseTrend,
  type InsightItem,
  type InsightRuleId,
} from '../services/insightService'
import './InsightsPage.css'

const periodOptions: Array<{ value: StatisticsRange; label: string }> = [
  { value: 'current-month', label: '本月' },
  { value: 'previous-month', label: '上月' },
  { value: '3-months', label: '3个月' },
  { value: '6-months', label: '6个月' },
  { value: '12-months', label: '12个月' },
  { value: 'custom', label: '自定义' },
]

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
          setLoadError(cause instanceof Error ? cause.message : '统计数据读取失败')
        }
      })
    return () => {
      active = false
    }
  }, [controls.range, startDate, endDate, refresh])

  const viewSideIncome = () => {
    navigate(`/insights/side-income?${controls.searchParams.toString()}`, {
      state: { sourceScrollY: window.scrollY },
    })
  }
  const openBills = (filters: BillNavigationFilters) =>
    navigateToBills(navigate, location.pathname, location.search, filters)

  return (
    <section aria-labelledby="insights-title" className="insights-page">
      <PageHeader
        title="洞察"
        subtitle="读懂你的收支"
        showEmoji={showEmoji}
      />
      <PeriodSelector controls={controls} />
      <ConsumptionInsightSection
        showEmoji={showEmoji}
        statisticsReady={Boolean(statistics)}
      />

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
        <>
          <section className="card insights-summary" aria-label="收支总览">
            <div className="insights-summary-main">
              <span className="supporting-text">总结余</span>
              <strong className={statistics.balance >= 0 ? 'income-text' : 'expense-text'}>
                {formatSignedMoney(statistics.balance)}
              </strong>
            </div>
            <div className="insights-summary-grid">
              <SummaryMetric label="总收入" amount={statistics.income} type="income" />
              <SummaryMetric label="总支出" amount={statistics.expense} type="expense" />
            </div>
            <div className="insights-comparison-grid">
              <ComparisonMetric
                label="支出 / 收入"
                value={formatPercent(statistics.expenseIncomeRatio)}
              />
              <ComparisonMetric
                label="收入环比"
                value={formatChange(statistics.incomeChangeRate)}
              />
              <ComparisonMetric
                label="支出环比"
                value={formatChange(statistics.expenseChangeRate)}
              />
            </div>
          </section>

          <SectionHeading title="收支趋势" detail={periodLabel(controls.range)} />
          <section className="card analytics-card">
            <p className="analytics-caption">
              {statistics.monthlyTrend.length} 个月 · 点击月份查看账单
            </p>
            <MonthTrendChart
              points={statistics.monthlyTrend}
              onSelect={(point, type) =>
                openBills({
                  type,
                  startDate: point.startDate,
                  endDate: point.endDate,
                })
              }
            />
            <div className="chart-legend">
              <span><i className="legend-dot income-dot" />收入</span>
              <span><i className="legend-dot expense-dot" />支出</span>
            </div>
          </section>

          <SectionHeading title="收入构成" detail={`年累计 ${formatMoney(statistics.yearToDateIncome)}`} />
          <section className="card analytics-card" id="income-statistics">
            <BreakdownList
              title="按分类"
              groups={statistics.incomeCategories}
              color="income"
              emptyText="所选周期暂无收入记录"
              onSelect={(group) =>
                openBills({
                  type: 'income',
                  categoryId: group.id,
                  startDate: statistics.period.startDate,
                  endDate: statistics.period.endDate,
                })
              }
            />
            <BreakdownList
              title="按渠道"
              groups={statistics.incomeSources}
              color="income"
              emptyText="所选周期暂无收入记录"
              onSelect={(group) =>
                openBills({
                  type: 'income',
                  sourceId: group.id === 'no-source' ? 'none' : group.id,
                  startDate: statistics.period.startDate,
                  endDate: statistics.period.endDate,
                })
              }
            />
            <div className="analytics-footnote">
              月均收入 {statistics.averageMonthlyIncome === undefined
                ? '暂无可比较数据'
                : `+${formatMoney(statistics.averageMonthlyIncome)}`}
              {' · '}最高收入月份 {statistics.highestIncomeMonth
                ? `${statistics.highestIncomeMonth.month} +${formatMoney(statistics.highestIncomeMonth.amount)}`
                : '暂无数据'}
            </div>
          </section>

          <SectionHeading title="支出分类排名" detail={`共 ${statistics.expenseCount} 笔`} />
          <section className="card analytics-card" id="expense-statistics">
            <BreakdownList
              groups={statistics.expenseCategories}
              color="expense"
              emptyText="所选周期暂无支出记录"
              onSelect={(group) =>
                openBills({
                  type: 'expense',
                  categoryId: group.id,
                  startDate: statistics.period.startDate,
                  endDate: statistics.period.endDate,
                })
              }
            />
            <div className="analytics-footnote">
              日均支出 -{formatMoney(statistics.averageDailyExpense)}
              {' · '}单笔最高 {statistics.highestExpense
                ? `-${formatMoney(statistics.highestExpense.amount)}`
                : '暂无数据'}
            </div>
          </section>

          <SectionHeading title="每日支出" detail={getCurrentLocalMonth()} />
          <section className="card analytics-card">
            <DailyTrendChart
              points={statistics.dailyExpenseTrend}
              onSelect={(date) =>
                openBills({ type: 'expense', startDate: date, endDate: date })
              }
            />
          </section>

          <SectionHeading title="每周支出" detail={periodLabel(controls.range)} />
          <section className="card analytics-card">
            <WeeklyTrendList
              points={statistics.weeklyExpenseTrend}
              onSelect={(point) =>
                openBills({
                  type: 'expense',
                  startDate: point.startDate,
                  endDate: point.endDate,
                })
              }
            />
          </section>

          <SectionHeading title="总收入目标" detail="按月记录与追踪" />
          <IncomeTargetPanel
            type="total"
            title="月度总收入目标"
            onChanged={() => setRefresh((version) => version + 1)}
          />

          <button
            className="side-income-entry"
            onClick={viewSideIncome}
            type="button"
          >
            <span className="side-income-entry-icon">
              {showEmoji ? '📈' : <ChartNoAxesCombined aria-hidden="true" />}
            </span>
            <span>
              <strong>副业收入分析</strong>
              <small>渠道表现、收入趋势与目标进度</small>
            </span>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </>
      )}
    </section>
  )
}

function ConsumptionInsightSection({
  showEmoji,
  statisticsReady,
}: {
  showEmoji: boolean
  statisticsReady: boolean
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [analysis, setAnalysis] = useState<Awaited<
    ReturnType<typeof getConsumptionInsights>
  >>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [trendResult, setTrendResult] = useState<{
    categoryId: string
    value?: CategoryExpenseTrend
    error?: string
  }>()
  const focus = searchParams.get('focus')
  const categoryId = searchParams.get('categoryId')
  const trendKey = focus === 'category-trend' && categoryId ? categoryId : ''
  const currentTrendResult =
    trendResult?.categoryId === trendKey ? trendResult : undefined
  const categoryTrend = currentTrendResult?.value
  const trendError = currentTrendResult?.error ?? ''
  const trendLoaded = !trendKey || Boolean(currentTrendResult)

  useEffect(() => {
    let active = true
    getConsumptionInsights()
      .then((result) => {
        if (active) {
          setAnalysis(result)
          setLoadError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setAnalysis(undefined)
          setLoadError(cause instanceof Error ? cause.message : '消费洞察计算失败')
        }
      })
    return () => {
      active = false
    }
  }, [refresh])

  useEffect(() => {
    let active = true
    if (!trendKey) return
    getExpenseCategoryTrend(trendKey)
      .then((result) => {
        if (active) setTrendResult({ categoryId: trendKey, value: result })
      })
      .catch((cause: unknown) => {
        if (active) {
          setTrendResult({
            categoryId: trendKey,
            error: cause instanceof Error ? cause.message : '分类趋势读取失败',
          })
        }
      })
    return () => {
      active = false
    }
  }, [trendKey])

  useEffect(() => {
    let targetId: string | undefined
    if (focus === 'income' || focus === 'expense') {
      if (!statisticsReady) return
      targetId = `${focus}-statistics`
    } else if (focus === 'category-trend') {
      if (!trendLoaded) return
      targetId = 'category-trend'
    }
    if (!targetId) return

    window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    })
  }, [focus, statisticsReady, trendLoaded, categoryTrend])

  const openTarget = (item: InsightItem) => {
    const params = new URLSearchParams(item.target.query)
    if (item.target.path === '/bills') {
      params.set('from', `${location.pathname}${location.search}`)
    }
    navigate(`${item.target.path}?${params.toString()}`, {
      state: { sourceScrollY: window.scrollY },
    })
  }
  const openBills = (filters: BillNavigationFilters) =>
    navigateToBills(navigate, location.pathname, location.search, filters)

  return (
    <>
      <SectionHeading title="消费洞察" detail="本地规则分析" />
      <section
        aria-label="消费洞察结果"
        className="card consumption-insights-card"
        id="consumption-insights"
      >
        {loadError ? (
          <div className="consumption-insights-empty">
            <p role="alert">暂无分析结果</p>
            <small>{loadError}</small>
            <button
              className="text-button"
              onClick={() => setRefresh((version) => version + 1)}
              type="button"
            >
              重试
            </button>
          </div>
        ) : !analysis ? (
          <p className="consumption-insights-empty" aria-live="polite">
            正在分析本地账单…
          </p>
        ) : analysis.insufficientData ? (
          <p className="consumption-insights-empty">
            {showEmoji && <span aria-hidden="true">🔍 </span>}
            数据不足，记满两个月账单后即可查看分析
          </p>
        ) : analysis.items.length === 0 ? (
          <p className="consumption-insights-empty">
            {showEmoji && <span aria-hidden="true">🌱 </span>}
            暂无可触发的分析，持续记录即可发现消费变化
          </p>
        ) : (
          <ul className="consumption-insight-list">
            {analysis.items.map((item) => {
              const Icon = insightRuleIcons[item.ruleId]
              return (
                <li key={item.id}>
                  <button
                    aria-label={`${item.ruleId}：${item.text}`}
                    className="consumption-insight-item"
                    onClick={() => openTarget(item)}
                    type="button"
                  >
                    <span className={`consumption-insight-icon insight-icon-${item.ruleId.toLowerCase()}`}>
                      {showEmoji && item.entityIcon
                        ? item.entityIcon
                        : <Icon aria-hidden="true" size={18} />}
                    </span>
                    <span className="consumption-insight-text">
                      <span className="consumption-insight-rule">{item.ruleId}</span>
                      <span>{item.text}</span>
                    </span>
                    <ChevronRight aria-hidden="true" className="consumption-insight-chevron" size={18} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {focus === 'category-trend' && (
        <>
          <SectionHeading
            title={categoryTrend?.category.name ?? '分类月度趋势'}
            detail="近 4 个月 · 点击月份查看账单"
          />
          <section className="card analytics-card category-trend-card" id="category-trend">
            {!trendLoaded ? (
              <p className="analytics-empty" aria-live="polite">正在读取分类趋势…</p>
            ) : trendError ? (
              <p className="analytics-empty" role="alert">
                分类趋势暂不可用：{trendError}
              </p>
            ) : !categoryTrend ? (
              <p className="analytics-empty">该分类暂无趋势数据</p>
            ) : (
              <div className="category-trend-points">
                {categoryTrend.points.map((point) => {
                  const maxAmount = Math.max(
                    ...categoryTrend.points.map(({ amount }) => amount),
                    1,
                  )
                  return (
                    <button
                      aria-label={`${point.month}，支出 ${formatMoney(point.amount)}，查看账单`}
                      className="category-trend-point"
                      key={point.month}
                      onClick={() =>
                        openBills({
                          type: 'expense',
                          categoryId: categoryTrend.category.id,
                          startDate: `${point.month}-01`,
                          endDate: lastDayOfMonth(point.month),
                        })
                      }
                      type="button"
                    >
                      <strong>{formatMoney(point.amount)}</strong>
                      <span className="category-trend-bar">
                        <i style={{ height: `${Math.max(4, (point.amount / maxAmount) * 100)}%` }} />
                      </span>
                      <small>{point.month.slice(5)}</small>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}

const insightRuleIcons: Record<InsightRuleId, LucideIcon> = {
  R1: ChartNoAxesCombined,
  R2: CircleDollarSign,
  R3: ArrowUpRight,
  R4: CircleDollarSign,
  R5: TrendingUp,
  R6: Repeat2,
  R7: CircleDollarSign,
  R8: ArrowUpRight,
  R9: ArrowDownRight,
  R10: CalendarDays,
}

export function SideIncomePage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const controls = usePeriodControls()
  const [statistics, setStatistics] = useState<SideIncomeStatistics>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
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

  const routeState =
    typeof location.state === 'object' && location.state !== null
      ? (location.state as { sourceScrollY?: unknown })
      : undefined
  const returnToInsights = () =>
    navigate(
      `/insights?${controls.searchParams.toString()}`,
      typeof routeState?.sourceScrollY === 'number'
        ? { state: { restoreScrollY: routeState.sourceScrollY } }
        : undefined,
    )
  const openBills = (filters: BillNavigationFilters) =>
    navigateToBills(navigate, location.pathname, location.search, filters)

  return (
    <section aria-labelledby="side-income-title" className="insights-page">
      <header className="secondary-page-header side-income-header">
        <button
          aria-label="返回洞察"
          className="back-button"
          onClick={returnToInsights}
          type="button"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div>
          <h1 className="page-title" id="side-income-title">副业收入</h1>
          <p className="page-subtitle">跟踪不同渠道的收入表现</p>
        </div>
      </header>
      <PeriodSelector controls={controls} />

      {loadError ? (
        <LoadError
          message={loadError}
          onRetry={() => setRefresh((version) => version + 1)}
        />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">
          正在整理副业收入…
        </div>
      ) : (
        <>
          <section className="card side-income-summary">
            <span className="supporting-text">本月副业总收入</span>
            <strong className="side-income-total income-text">
              {formatSignedMoney(statistics.currentMonth)}
            </strong>
            <div className="side-income-summary-grid">
              <SummaryMetric label="本年度累计" amount={statistics.yearToDate} type="income" />
              <SummaryMetric label="历史累计" amount={statistics.allTime} type="income" />
              <ComparisonMetric
                label="副业占本月收入"
                value={formatPercent(statistics.shareOfTotalIncome)}
              />
              <ComparisonMetric
                label="较上月"
                value={formatChange(statistics.monthChangeRate)}
              />
            </div>
          </section>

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

          <SectionHeading title="渠道表现" detail="本月 · 年累计 · 历史" />
          {statistics.sources.map((item) => (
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
                <strong className="income-text">{formatSignedMoney(item.currentMonth)}</strong>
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
                  openBills({
                    type: 'income',
                    sourceId: item.source.id,
                    categoryId: group.id,
                    startDate: statistics.period.startDate,
                    endDate: statistics.period.endDate,
                  })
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
          ))}

          <SectionHeading title="副业收入目标" detail="按月记录与追踪" />
          <IncomeTargetPanel
            type="side"
            title="月度副业收入目标"
            onChanged={() => setRefresh((version) => version + 1)}
          />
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
    if (value === 'custom') {
      next.set('startDate', customStartDate)
      next.set('endDate', customEndDate)
    }
    setSearchParams(next, { replace: true })
  }
  const applyCustomRange = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = new URLSearchParams(searchParams)
    next.set('range', 'custom')
    next.set('startDate', customStartDate)
    next.set('endDate', customEndDate)
    setSearchParams(next, { replace: true })
  }
  const start = searchParams.get('startDate')
  const end = searchParams.get('endDate')
  return {
    searchParams,
    range,
    customRange:
      range === 'custom' && start && end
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

function PeriodSelector({ controls }: { controls: PeriodControls }) {
  return (
    <>
      <div className="range-selector" aria-label="统计周期">
        {periodOptions.map(({ value, label }) => (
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
      {controls.range === 'custom' && (
        <form className="custom-range-form" onSubmit={controls.applyCustomRange}>
          <label>
            开始日期
            <input
              max={controls.customEndDate}
              onChange={(event) => controls.setCustomStartDate(event.target.value)}
              required
              type="date"
              value={controls.customStartDate}
            />
          </label>
          <label>
            结束日期
            <input
              min={controls.customStartDate}
              onChange={(event) => controls.setCustomEndDate(event.target.value)}
              required
              type="date"
              value={controls.customEndDate}
            />
          </label>
          <button className="secondary-button" type="submit">应用</button>
        </form>
      )}
    </>
  )
}

function PageHeader({
  title,
  subtitle,
  showEmoji,
}: {
  title: string
  subtitle: string
  showEmoji: boolean
}) {
  return (
    <header className="page-header">
      <div>
        <h1 className="page-title" id="insights-title">{title}</h1>
        <p className="page-subtitle">{subtitle}</p>
      </div>
      <div className="avatar" aria-label="简账个人中心">
        {showEmoji ? '🌿' : <ChartNoAxesCombined aria-hidden="true" />}
      </div>
    </header>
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
  return (
    <div className="comparison-metric">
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

function MonthTrendChart({
  points,
  onSelect,
}: {
  points: MonthTrendPoint[]
  onSelect: (point: MonthTrendPoint, type: TransactionType) => void
}) {
  const maxAmount = Math.max(1, ...points.flatMap(({ income, expense }) => [income, expense]))
  if (points.length === 0 || maxAmount === 1 && points.every(({ income, expense }) => !income && !expense)) {
    return <EmptyChart text="所选周期暂无收支记录" />
  }
  return (
    <div className="month-trend-scroll">
      <div className="month-trend-chart">
        {points.map((point) => (
          <div className="month-trend-column" key={point.month}>
            <div className="month-trend-bars">
              <ChartBar
                amount={point.income}
                color="income"
                label={`${point.month}收入 +${formatMoney(point.income)}`}
                maxAmount={maxAmount}
                onClick={() => onSelect(point, 'income')}
              />
              <ChartBar
                amount={point.expense}
                color="expense"
                label={`${point.month}支出 -${formatMoney(point.expense)}`}
                maxAmount={maxAmount}
                onClick={() => onSelect(point, 'expense')}
              />
            </div>
            <span>{point.month.slice(2)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function DailyTrendChart({
  points,
  onSelect,
}: {
  points: Array<{ date: string; amount: number }>
  onSelect: (date: string) => void
}) {
  const maxAmount = Math.max(1, ...points.map(({ amount }) => amount))
  if (points.every(({ amount }) => amount === 0)) {
    return <EmptyChart text="本月还没有支出记录" />
  }
  return (
    <div className="daily-trend-scroll">
      <div className="daily-trend-chart">
        {points.map((point, index) => (
          <button
            aria-label={`${point.date}支出 -${formatMoney(point.amount)}，查看账单`}
            className="daily-trend-column"
            key={point.date}
            onClick={() => onSelect(point.date)}
            type="button"
          >
            <span className="daily-bar-track">
              <i
                className="daily-bar-fill expense-fill"
                style={{ height: `${Math.max(point.amount > 0 ? 5 : 0, (point.amount / maxAmount) * 100)}%` }}
              />
            </span>
            <small>{index === 0 || (index + 1) % 5 === 0 || index === points.length - 1
              ? String(index + 1)
              : ''}</small>
          </button>
        ))}
      </div>
      <p className="analytics-caption">金额以整数分汇总；点击日期筛选账单</p>
    </div>
  )
}

function WeeklyTrendList({
  points,
  onSelect,
}: {
  points: WeekTrendPoint[]
  onSelect: (point: WeekTrendPoint) => void
}) {
  const maxAmount = Math.max(1, ...points.map(({ amount }) => amount))
  if (points.length === 0 || points.every(({ amount }) => amount === 0)) {
    return <EmptyChart text="所选周期暂无支出记录" />
  }
  return (
    <div className="weekly-trend-list">
      {points.map((point) => (
        <button
          aria-label={`${point.weekYear}年第${point.weekNumber}周，支出 -${formatMoney(point.amount)}，查看账单`}
          className="weekly-trend-row"
          key={`${point.weekYear}-${point.weekNumber}`}
          onClick={() => onSelect(point)}
          type="button"
        >
          <span>{point.label}</span>
          <i className="weekly-bar-track">
            <b style={{ width: `${(point.amount / maxAmount) * 100}%` }} />
          </i>
          <strong>-{formatMoney(point.amount)}</strong>
        </button>
      ))}
    </div>
  )
}

function ChartBar({
  amount,
  color,
  label,
  maxAmount,
  onClick,
}: {
  amount: number
  color: 'income' | 'expense'
  label: string
  maxAmount: number
  onClick: () => void
}) {
  return (
    <button
      aria-label={`${label}，查看账单`}
      className="month-bar-button"
      onClick={onClick}
      type="button"
    >
      <i
        className={`month-bar-fill ${color}-fill`}
        style={{ height: `${Math.max(amount > 0 ? 4 : 0, (amount / maxAmount) * 100)}%` }}
      />
    </button>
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

function IncomeTargetPanel({
  type,
  title,
  onChanged,
}: {
  type: IncomeTargetType
  title: string
  onChanged: () => void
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
      onChanged()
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
            {type === 'side' ? '公众号、知乎及其他已指定渠道的收入' : '全部收入，包含普通收入与副业收入'}
          </p>
        </div>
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
      </div>

      <div className="target-progress">
        <div className="target-progress-label">
          <span>当月完成</span>
          <strong>+{formatMoney(activeProgress?.actualAmount ?? 0)}</strong>
        </div>
        {activeProgress?.targetAmount === undefined ? (
          <p className="target-not-set">未设置目标</p>
        ) : (
          <>
            <div
              aria-label={`目标完成率 ${rate?.toFixed(1) ?? '0.0'}%`}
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
      {error && <p className="insights-error" role="alert">{error}</p>}
      {notice && <p className="target-notice" role="status">{notice}</p>}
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

function parseRange(value: string | null): StatisticsRange {
  const legacy: Record<string, StatisticsRange> = {
    本月: 'current-month',
    上月: 'previous-month',
    '3个月': '3-months',
    '6个月': '6-months',
    '12个月': '12-months',
  }
  if (value && value in legacy) return legacy[value]
  return periodOptions.some(({ value: option }) => option === value)
    ? (value as StatisticsRange)
    : '6-months'
}

function periodLabel(range: StatisticsRange): string {
  return periodOptions.find((option) => option.value === range)?.label ?? '6个月'
}

function formatMoney(cents: number): string {
  return `¥${(cents / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function lastDayOfMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const date = new Date(year, monthNumber, 0)
  return `${month}-${String(date.getDate()).padStart(2, '0')}`
}

function formatSignedMoney(cents: number): string {
  const sign = cents >= 0 ? '+' : '-'
  return `${sign}${formatMoney(Math.abs(cents))}`
}

function formatPercent(value: number | undefined): string {
  return value === undefined ? '暂无可比较数据' : `${value.toFixed(1)}%`
}

function formatChange(value: number | undefined): string {
  if (value === undefined) return '暂无可比较数据'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)}%`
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

