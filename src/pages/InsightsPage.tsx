import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ChartNoAxesCombined, ChevronRight } from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type {
  IncomeCategoryGroup,
  IncomeSource,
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

const CHANNEL_PERIOD_OPTIONS: Array<{ value: StatisticsRange; label: string }> = [
  { value: '1-month', label: '本月' },
  { value: '3-months', label: '3个月' },
  { value: '6-months', label: '6个月' },
  { value: '12-months', label: '12个月' },
]

type ChannelInsightSegment = {
  text: string
  tone?: 'income' | 'expense' | 'wechat' | 'zhihu'
  bold?: boolean
}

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
  // 洞察页的周期选项为 1/3/6/12/24 个月，默认「本月」对应 '1-month'
  const controls = usePeriodControls('1-month')
  const [statistics, setStatistics] = useState<OverviewStatistics>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [monthlyTrend6, setMonthlyTrend6] = useState<MonthTrendPoint[]>([])
  const [yearAgo, setYearAgo] = useState<OverviewStatistics>()
  const [targets, setTargets] = useState<{
    total?: IncomeTargetProgress
    side?: IncomeTargetProgress
  }>()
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

  // 去年同期数据，用于同比
  useEffect(() => {
    if (!statistics) {
      setYearAgo(undefined)
      return
    }
    let active = true
    getOverviewStatistics('custom', {
      startDate: shiftYearDate(statistics.period.startDate, -1),
      endDate: shiftYearDate(statistics.period.endDate, -1),
    })
      .then((result) => {
        if (active) setYearAgo(result)
      })
      .catch(() => {
        if (active) setYearAgo(undefined)
      })
    return () => {
      active = false
    }
  }, [statistics])

  useEffect(() => {
    let active = true
    const month = getCurrentLocalMonth()
    Promise.all([
      getIncomeTargetProgress(month, 'total'),
      getIncomeTargetProgress(month, 'side'),
    ])
      .then(([total, side]) => {
        if (active) setTargets({ total, side })
      })
      .catch(() => {
        if (active) setTargets(undefined)
      })
    return () => {
      active = false
    }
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
        <>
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
                tone="expense"
              />
              <ComparisonMetric
                label="收入较上期"
                value={formatChange(statistics.incomeChangeRate)}
                tone={comparisonTone('income', statistics.incomeChangeRate)}
              />
              <ComparisonMetric
                label="支出较上期"
                value={formatChange(statistics.expenseChangeRate)}
                tone={comparisonTone('expense', statistics.expenseChangeRate)}
              />
            </div>
          </section>
          <PeriodBrief
            statistics={statistics}
            yearAgo={yearAgo}
            targets={targets}
            monthlyTrend={monthlyTrend6}
          />
        </>
      )}

      <MonthlyBalanceLineCard data={monthlyTrend6} />

      <div className="insights-quick-links">
        <button
          className="quick-link-row quick-link-income"
          onClick={() => navigate(`/income-analysis?range=${controls.range}`)}
          type="button"
        >
          <span className="quick-link-icon quick-link-icon-income" aria-hidden="true">📈</span>
          <span className="quick-link-label">总收入分析</span>
          <ChevronRight size={18} aria-hidden="true" className="quick-link-chevron" />
        </button>
        <button
          className="quick-link-row quick-link-expense"
          onClick={() => navigate(`/expense-analysis?range=${controls.range}`)}
          type="button"
        >
          <span className="quick-link-icon quick-link-icon-expense" aria-hidden="true">📉</span>
          <span className="quick-link-label">总支出分析</span>
          <ChevronRight size={18} aria-hidden="true" className="quick-link-chevron" />
        </button>
        <button
          className="quick-link-row quick-link-income"
          onClick={() => navigate(`/side-income-analysis?range=${controls.range}`)}
          type="button"
        >
          <span className="quick-link-icon quick-link-icon-income" aria-hidden="true">🪙</span>
          <span className="quick-link-label">副业收入分析</span>
          <ChevronRight size={18} aria-hidden="true" className="quick-link-chevron" />
        </button>
        <button
          className="quick-link-row quick-link-insight"
          onClick={() => navigate('/yearly-report')}
          type="button"
        >
          <span className="quick-link-icon quick-link-icon-insight" aria-hidden="true">🗓️</span>
          <span className="quick-link-label">年度报告</span>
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

interface BriefCategoryChange {
  key: string
  name: string
  icon: string
  type: TransactionType
  delta: number
  rate: number
}

function PeriodBrief({
  statistics,
  yearAgo,
  targets,
  monthlyTrend,
}: {
  statistics: OverviewStatistics
  yearAgo?: OverviewStatistics
  targets?: { total?: IncomeTargetProgress; side?: IncomeTargetProgress }
  monthlyTrend: MonthTrendPoint[]
}) {
  const incomeYoy = yearAgo
    ? calcChangeRate(statistics.income, yearAgo.income)
    : undefined
  const expenseYoy = yearAgo
    ? calcChangeRate(statistics.expense, yearAgo.expense)
    : undefined

  const changes: BriefCategoryChange[] = [
    ...statistics.expenseCategories.map((group) => ({
      group,
      type: 'expense' as const,
    })),
    ...statistics.incomeCategories.map((group) => ({
      group,
      type: 'income' as const,
    })),
  ]
    .filter(({ group }) => group.hasComparison && group.changeRate !== undefined)
    .map(({ group, type }) => {
      const rate = group.changeRate ?? 0
      const previous = rate === -100 ? 0 : group.amount / (1 + rate / 100)
      return {
        key: `${type}-${group.id}`,
        name: group.name,
        icon: group.icon,
        type,
        delta: group.amount - previous,
        rate,
      }
    })
    .filter((item) => Math.abs(item.delta) >= 1)
    .sort((left, right) => Math.abs(right.delta) - Math.abs(left.delta))
    .slice(0, 3)

  const trendNote = buildTrendNote(monthlyTrend)

  return (
    <section className="card insights-brief" aria-label="本期小结">
      <h2 className="insights-brief-title">本期小结</h2>
      <p className="insights-brief-sentence">
        收入{' '}
        <strong className="income-text">
          {formatMoney(statistics.income)}
        </strong>
        （环比{' '}
        <strong
          className={comparisonToneClass('income', statistics.incomeChangeRate)}
        >
          {formatChange(statistics.incomeChangeRate)}
        </strong>
        ），支出{' '}
        <strong className="expense-text">
          {formatMoney(statistics.expense)}
        </strong>
        （环比{' '}
        <strong
          className={comparisonToneClass('expense', statistics.expenseChangeRate)}
        >
          {formatChange(statistics.expenseChangeRate)}
        </strong>
        ），结余{' '}
        <strong
          className={statistics.balance >= 0 ? 'income-text' : 'expense-text'}
        >
          {formatSignedMoney(statistics.balance)}
        </strong>
        。
      </p>
      {yearAgo && (
        <p className="insights-brief-sentence insights-brief-yoy">
          同比去年同期：收入{' '}
          <strong className={comparisonToneClass('income', incomeYoy)}>
            {formatChange(incomeYoy)}
          </strong>
          ，支出{' '}
          <strong className={comparisonToneClass('expense', expenseYoy)}>
            {formatChange(expenseYoy)}
          </strong>
          。
        </p>
      )}
      <div className="insights-brief-targets">
        <ComparisonMetric
          label="本月总收入目标"
          value={formatTarget(targets?.total)}
          tone={targetTone(targets?.total)}
        />
        <ComparisonMetric
          label="本月副业目标"
          value={formatTarget(targets?.side)}
          tone={targetTone(targets?.side)}
        />
      </div>
      {changes.length > 0 && (
        <div className="insights-brief-changes">
          <span className="supporting-text">变化最大的分类</span>
          <ul>
            {changes.map((item) => (
              <li key={item.key}>
                <span className="insights-brief-change-name">
                  <span aria-hidden="true">{item.icon}</span> {item.name}
                </span>
                <span className="insights-brief-change-value">
                  <strong className={changeTone(item.type, item.delta)}>
                    {item.delta >= 0 ? '+' : '-'}
                    {formatMoney(Math.abs(item.delta))}
                  </strong>
                  <small className={changeTone(item.type, item.rate)}>
                    {formatChange(item.rate)}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {trendNote && <p className="insights-brief-note">{trendNote}</p>}
    </section>
  )
}

function calcChangeRate(
  current: number,
  previous: number,
): number | undefined {
  return previous === 0 ? undefined : ((current - previous) / previous) * 100
}

function changeTone(type: TransactionType, delta: number): string {
  const positive = delta >= 0
  if (type === 'expense') return positive ? 'expense-text' : 'income-text'
  return positive ? 'income-text' : 'expense-text'
}

function formatTarget(progress?: IncomeTargetProgress): string {
  if (!progress || progress.targetAmount === undefined) return '未设置'
  const rate = progress.completionRate
  return rate === undefined ? '未设置' : `${rate.toFixed(2)}%`
}

// 目标完成率：达成用绿色，未达成用警示色，便于一眼识别进度。
function targetTone(progress?: IncomeTargetProgress): MetricTone {
  const rate = progress?.completionRate
  if (progress?.targetAmount === undefined || rate === undefined) {
    return 'neutral'
  }
  return rate >= 100 ? 'income' : 'warning'
}

function buildTrendNote(trend: MonthTrendPoint[]): string | undefined {
  // 排除当月（数据不完整）后再判断趋势
  const months = trend.slice(0, Math.max(0, trend.length - 1))
  if (months.length < 2) return undefined
  const notes: string[] = []

  let direction = 0
  let streak = 0
  for (let index = months.length - 1; index > 0; index -= 1) {
    const diff = months[index].expense - months[index - 1].expense
    const current = diff > 0 ? 1 : diff < 0 ? -1 : 0
    if (current === 0) break
    if (direction === 0) direction = current
    else if (current !== direction) break
    streak += 1
  }
  if (streak >= 2) {
    notes.push(`支出已连续 ${streak} 个月${direction > 0 ? '上升' : '下降'}`)
  }

  const withExpense = months.filter((month) => month.expense > 0)
  if (withExpense.length >= 3) {
    const average =
      withExpense.reduce((sum, month) => sum + month.expense, 0) /
      withExpense.length
    const latest = withExpense[withExpense.length - 1]
    if (average > 0 && latest.expense > average * 1.5) {
      notes.push(
        `${latest.month.slice(5)} 月支出明显高于月均（${(latest.expense / average).toFixed(2)} 倍）`,
      )
    }
  }

  return notes.length > 0 ? `📌 ${notes.join('；')}` : undefined
}

export function ExpensePage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const controls = usePeriodControls('day')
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
          <section
            className="card insights-summary expense-summary-card"
            aria-label="支出总览"
          >
            <div className="insights-summary-main">
              <span className="supporting-text">{periodLabel(controls.range)}总支出</span>
              <strong className="expense-text">-{formatMoney(statistics.expense)}</strong>
            </div>
            <div className="insights-summary-grid">
              <MetricValue label="支出笔数" value={`${statistics.expenseCount} 笔`} />
              <ComparisonMetric
                label="较上期"
                value={formatChange(statistics.expenseChangeRate)}
                tone={comparisonTone('expense', statistics.expenseChangeRate)}
              />
            </div>
            <div className="insights-comparison-grid expense-comparison-grid">
              <ComparisonMetric
                label="日均支出"
                value={`-${formatMoney(statistics.averageDailyExpense)}`}
                tone="expense"
              />
              <ComparisonMetric
                label="单笔最高"
                value={statistics.highestExpense
                  ? `-${formatMoney(statistics.highestExpense.amount)}`
                  : '暂无'}
                tone="expense"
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
              emptyText="暂无"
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
  const controls = usePeriodControls('day')
  const [statistics, setStatistics] = useState<SideIncomeStatistics>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [selectedOption, setSelectedOption] = useState<string>('all')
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

  const getCategoryOption = (categoryId: string) =>
    statistics?.incomeCategoryOptions.find((c) => c.id === categoryId)
  const getCategoryGroup = (categoryId: string): IncomeCategoryGroup | undefined =>
    getCategoryOption(categoryId)?.incomeGroup ?? undefined
  const getCategorySourceId = (categoryId: string): string | null =>
    getCategoryOption(categoryId)?.sourceId ?? null

  // 收入渠道管理里新增的自定义渠道，也会作为「收入分类」的独立选项出现
  const customSources: IncomeSource[] =
    statistics?.sources
      .map(({ source }) => source)
      .filter((source) => !isIncomeGroupKey(source.id)) ?? []
  const selectedSource = customSources.find(
    (source) => source.id === selectedOption,
  )

  const incomeCategories = statistics?.incomeCategories ?? []
  const filteredCategories =
    selectedOption === 'all'
      ? incomeCategories
      : selectedSource
        ? incomeCategories.filter(
            (cat) => getCategorySourceId(cat.id) === selectedSource.id,
          )
        : incomeCategories.filter(
            (cat) => getCategoryGroup(cat.id) === selectedOption,
          )

  // 「全部收入」时把自定义渠道单独成项，并从所属分类组中扣除，避免重复统计
  const allChartSeries: StatisticsGroup[] = (() => {
    const groups = statistics?.incomeGroups ?? []
    if (customSources.length === 0) return groups
    const customCategories = incomeCategories.filter((cat) =>
      customSources.some(
        (source) => source.id === getCategorySourceId(cat.id),
      ),
    )
    const excludedByGroup = new Map<string, { amount: number; count: number }>()
    for (const cat of customCategories) {
      const group = getCategoryGroup(cat.id)
      if (!group) continue
      const current = excludedByGroup.get(group) ?? { amount: 0, count: 0 }
      current.amount += cat.amount
      current.count += cat.count
      excludedByGroup.set(group, current)
    }
    const adjustedGroups = groups
      .map((group) => {
        const excluded = excludedByGroup.get(group.id)
        if (!excluded) return group
        return {
          ...group,
          amount: group.amount - excluded.amount,
          count: group.count - excluded.count,
        }
      })
      .filter((group) => group.count > 0 || group.amount > 0)
    const sourceGroups: StatisticsGroup[] = customSources.map((source) => {
      const cats = customCategories.filter(
        (cat) => getCategorySourceId(cat.id) === source.id,
      )
      return {
        id: source.id,
        name: source.name,
        icon: source.icon,
        amount: cats.reduce((sum, cat) => sum + cat.amount, 0),
        count: cats.reduce((sum, cat) => sum + cat.count, 0),
        share: undefined,
      }
    })
    return [...adjustedGroups, ...sourceGroups]
  })()

  const chartSeries: StatisticsGroup[] =
    selectedOption === 'all' ? allChartSeries : filteredCategories

  const chartTotal = chartSeries.reduce((sum, g) => sum + g.amount, 0)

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
          <section className="card side-income-summary income-summary-card">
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
                tone="income"
              />
              <ComparisonMetric
                label="较上期"
                value={formatChange(statistics.periodChangeRate)}
                tone={comparisonTone('income', statistics.periodChangeRate)}
              />
            </div>
          </section>

          <SectionHeading title="收入分类" />
          <IncomeGroupSelector
            selected={selectedOption}
            sources={customSources}
            onChange={(value) => setSelectedOption(value)}
          />
          <section className="card analytics-card">
            <BreakdownList
              groups={filteredCategories}
              color="income"
              emptyText="暂无"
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

          {selectedOption === 'all' && (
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

          <SectionHeading
            title="收入统计"
            detail={`+${formatMoney(chartTotal)} · ${chartSeries.length} 项`}
          />
          <IncomeStatisticsChart
            series={chartSeries}
            onSelect={(group) =>
              selectedOption === 'all'
                ? setSelectedOption(group.id)
                : navigateToCategoryStatistics(
                    navigate,
                    location.pathname,
                    location.search,
                    group.id,
                    'income',
                  )
            }
          />

        </>
      )}
    </section>
  )
}

export function ChannelPerformancePage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const controls = usePeriodControls('1-month')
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
          setLoadError(
            cause instanceof Error ? cause.message : '渠道表现读取失败',
          )
        }
      })
    return () => {
      active = false
    }
  }, [controls.range, startDate, endDate, refresh])

  // 近 12 个月用于趋势对比、稳定性与预测；上一周期用于计算“较上期”。
  const [trendStatistics, setTrendStatistics] = useState<SideIncomeStatistics>()
  const [previousStatistics, setPreviousStatistics] =
    useState<SideIncomeStatistics>()

  useEffect(() => {
    if (!statistics) return
    let active = true
    Promise.all([
      getSideIncomeStatistics('12-months'),
      getSideIncomeStatistics('custom', {
        startDate: statistics.period.comparisonStartDate,
        endDate: statistics.period.comparisonEndDate,
      }),
    ])
      .then(([trend, previous]) => {
        if (!active) return
        setTrendStatistics(trend)
        setPreviousStatistics(previous)
      })
      .catch(() => {
        if (!active) return
        setTrendStatistics(undefined)
        setPreviousStatistics(undefined)
      })
    return () => {
      active = false
    }
  }, [statistics])

  const openBills = (filters: BillNavigationFilters) =>
    navigateToBills(navigate, location.pathname, location.search, filters)

  const channels = (statistics?.sources ?? [])
    .filter(
      ({ source }) => source.id === 'wechat' || source.id === 'zhihu',
    )
    .sort((left, right) => left.source.sortOrder - right.source.sortOrder)

  const channelsTotal = channels.reduce(
    (total, item) => total + item.periodAmount,
    0,
  )
  const channelsShare =
    statistics && statistics.periodAmount > 0
      ? (channelsTotal / statistics.periodAmount) * 100
      : undefined
  const previousTotal = (previousStatistics?.sources ?? [])
    .filter(({ source }) => source.id === 'wechat' || source.id === 'zhihu')
    .reduce((total, item) => total + item.periodAmount, 0)
  const channelsChangeRate = calcChangeRate(channelsTotal, previousTotal)

  const trendMonths = trendStatistics?.monthlyTrend ?? []
  const currentMonth = getCurrentLocalDate().slice(0, 7)
  const completeMonths = trendMonths.filter((point) => point.month < currentMonth)
  // 平台对比跟随所选周期：本月 1 个点，3/6/12 个月对应最近 3/6/12 个月。
  const chartMonthCount =
    controls.range === '1-month'
      ? 1
      : controls.range === '3-months'
        ? 3
        : controls.range === '6-months'
          ? 6
          : 12
  const chartMonths = trendMonths.slice(-chartMonthCount)

  const channelMetrics = channels.map((item) => {
    const previousItem = previousStatistics?.sources.find(
      ({ source }) => source.id === item.source.id,
    )
    const changeRate = calcChangeRate(
      item.periodAmount,
      previousItem?.periodAmount ?? 0,
    )
    const share =
      channelsTotal > 0 ? (item.periodAmount / channelsTotal) * 100 : undefined
    const tone: 'wechat' | 'zhihu' =
      item.source.id === 'wechat' ? 'wechat' : 'zhihu'
    const activeValues = trendMonths
      .map((point) => point.sources[item.source.id] ?? 0)
      .filter((value) => value > 0)
    const activeMonths = activeValues.length
    const mean =
      activeMonths > 0
        ? activeValues.reduce((total, value) => total + value, 0) /
          activeMonths
        : 0
    const deviation =
      activeMonths > 0
        ? Math.sqrt(
            activeValues.reduce(
              (total, value) => total + (value - mean) ** 2,
              0,
            ) / activeMonths,
          )
        : 0
    // 至少有两个有收入月份，波动率才有参考意义。
    const volatility =
      activeMonths >= 2 && mean > 0 ? (deviation / mean) * 100 : undefined
    const completeValues = completeMonths.map(
      (point) => point.sources[item.source.id] ?? 0,
    )
    let growthMonths = 0
    for (let index = completeValues.length - 1; index > 0; index -= 1) {
      if (completeValues[index] > completeValues[index - 1]) {
        growthMonths += 1
      } else {
        break
      }
    }
    const { topCategory, topShare, top3Share } = categoryConcentration(
      item.categories,
    )
    return {
      item,
      tone,
      changeRate,
      share,
      volatility,
      activeMonths,
      forecast: weightedForecast(completeValues),
      topCategory,
      topShare,
      top3Share,
      growthMonths,
    }
  })

  const channelTextTone = (sourceId: string): 'wechat' | 'zhihu' =>
    sourceId === 'wechat' ? 'wechat' : 'zhihu'
  const channelInsights: ChannelInsightSegment[][] = []
  if (channelsTotal === 0) {
    channelInsights.push([
      { text: '本期暂无公众号或知乎平台收入。', bold: true },
    ])
  } else {
    channelInsights.push([
      { text: `${periodLabel(controls.range)}渠道收入 ` },
      { text: `+${formatMoney(channelsTotal)}`, tone: 'income', bold: true },
      { text: '，占副业收入 ' },
      { text: formatPercent(channelsShare), tone: 'income', bold: true },
      { text: '。' },
    ])
    const leading = [...channelMetrics].sort(
      (left, right) => right.item.periodAmount - left.item.periodAmount,
    )[0]
    if (leading && leading.share !== undefined) {
      channelInsights.push([
        {
          text: leading.item.source.name,
          tone: channelTextTone(leading.item.source.id),
          bold: true,
        },
        { text: '贡献 ' },
        {
          text: formatPercent(leading.share),
          tone: channelTextTone(leading.item.source.id),
          bold: true,
        },
        { text: '，是本期主要收入来源。', bold: true },
      ])
    }
    for (const metric of channelMetrics) {
      if (metric.changeRate !== undefined) {
        channelInsights.push([
          {
            text: metric.item.source.name,
            tone: channelTextTone(metric.item.source.id),
            bold: true,
          },
          { text: `较上期${metric.changeRate >= 0 ? '增长' : '下降'} ` },
          {
            text: `${Math.abs(metric.changeRate).toFixed(2)}%`,
            tone: metric.changeRate >= 0 ? 'income' : 'expense',
            bold: true,
          },
          { text: '。' },
        ])
      }
      if (metric.topCategory && metric.topShare !== undefined) {
        channelInsights.push([
          {
            text: metric.item.source.name,
            tone: channelTextTone(metric.item.source.id),
            bold: true,
          },
          { text: '收入主要来自 ' },
          {
            text: metric.topCategory.name,
            tone: channelTextTone(metric.item.source.id),
            bold: true,
          },
          { text: '，占该渠道 ' },
          {
            text: formatPercent(metric.topShare),
            tone: channelTextTone(metric.item.source.id),
            bold: true,
          },
          { text: '。' },
        ])
      }
    }
    const forecastTotal = channelMetrics.reduce(
      (total, metric) => total + (metric.forecast ?? 0),
      0,
    )
    if (forecastTotal > 0) {
      channelInsights.push([
        { text: '按近 3 个月走势，下月渠道收入预计约 ' },
        { text: formatMoney(forecastTotal), tone: 'income', bold: true },
        { text: '。' },
      ])
    }
  }

  return (
    <section
      aria-labelledby="channel-performance-title"
      className="insights-page"
    >
      <PageHeader
        title="渠道表现"
        titleId="channel-performance-title"
        subtitle="公众号 · 知乎平台"
        showEmoji={showEmoji}
        onBack={() => navigate('/profile')}
      />
      <PeriodSelector controls={controls} options={CHANNEL_PERIOD_OPTIONS} />

      {loadError ? (
        <LoadError
          message={loadError}
          onRetry={() => setRefresh((version) => version + 1)}
        />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">
          正在整理渠道数据…
        </div>
      ) : channels.length === 0 ? (
        <section className="card analytics-card" aria-live="polite">
          <p className="analytics-empty">暂无</p>
        </section>
      ) : (
        <>
          <section className="card channel-overview-card">
            <div className="channel-overview-head">
              <span className="supporting-text">
                {periodLabel(controls.range)}渠道收入
              </span>
              <strong className="income-text">
                {formatSignedMoney(channelsTotal)}
              </strong>
            </div>
            <div className="channel-metrics">
              <MetricValue
                label="占副业收入"
                value={formatPercent(channelsShare)}
              />
              <MetricValue
                label="渠道合计较上期"
                value={formatChange(channelsChangeRate)}
                tone={comparisonTone('income', channelsChangeRate)}
              />
              {channelMetrics.map(({ item, share }) => (
                <MetricValue
                  key={item.source.id}
                  label={`${item.source.name}占比`}
                  value={formatPercent(share)}
                />
              ))}
            </div>
          </section>

          <SectionHeading
            title="平台对比"
            detail={periodLabel(controls.range)}
          />
          <section className="card analytics-card">
            <ChannelComparisonChart
              trend={chartMonths}
              sources={channels}
            />
            <div className="chart-legend">
              {channels.map(({ source }) => (
                <span key={source.id}>
                  <i
                    className={`legend-dot ${sourceColorClass(source.id)}`}
                  />
                  {source.name}
                </span>
              ))}
            </div>
          </section>

          <SectionHeading title="渠道洞察" />
          <section className="card analytics-card">
            <ul className="channel-insights">
              {channelInsights.map((segments, index) => (
                <li key={index}>
                  {segments.map((segment, segmentIndex) => (
                    <span
                      className={
                        [
                          segment.tone ? `${segment.tone}-text` : '',
                          segment.bold ? 'insight-emphasis' : '',
                        ]
                          .filter(Boolean)
                          .join(' ') || undefined
                      }
                      key={segmentIndex}
                    >
                      {segment.text}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </section>

          <SectionHeading title="渠道详情" detail="所选周期 · 年累计 · 历史" />
          {channelMetrics.map(
            ({
              item,
              tone,
              changeRate,
              share,
              volatility,
              activeMonths,
              forecast,
              topCategory,
              topShare,
              top3Share,
              growthMonths,
            }) => (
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
                <span
                  className={`channel-icon ${sourceColorClass(item.source.id)}`}
                >
                  {showEmoji ? (
                    item.source.icon
                  ) : (
                    <ChartNoAxesCombined aria-hidden="true" />
                  )}
                </span>
                <span className="channel-name">{item.source.name}</span>
                <strong className={`${tone}-text`}>
                  {formatSignedMoney(item.periodAmount)}
                </strong>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
              <p className="channel-subheading">规模与增长</p>
              <div className="channel-metrics">
                <MetricValue
                  label="占渠道收入"
                  value={formatPercent(share)}
                  tone={tone}
                />
                <MetricValue
                  label="较上期"
                  value={formatChange(changeRate)}
                  tone={tone}
                />
                <MetricValue
                  label="本年度"
                  value={`+${formatMoney(item.yearToDate)}`}
                  tone={tone}
                />
                <MetricValue
                  label="历史累计"
                  value={`+${formatMoney(item.allTime)}`}
                  tone={tone}
                />
                <MetricValue
                  label="月均"
                  value={
                    item.monthlyAverage === undefined
                      ? '暂无'
                      : `+${formatMoney(item.monthlyAverage)}`
                  }
                  tone={tone}
                />
                <MetricValue
                  label="最高月份"
                  value={
                    item.highestMonth
                      ? `${item.highestMonth.month} +${formatMoney(item.highestMonth.amount)}`
                      : '暂无'
                  }
                  tone={tone}
                />
              </div>
              <p className="channel-subheading">结构与稳定性</p>
              <div className="channel-metrics">
                <MetricValue
                  label="最大类别"
                  value={
                    topCategory && topShare !== undefined
                      ? `${topCategory.name} ${formatPercent(topShare)}`
                      : '暂无'
                  }
                  tone={tone}
                />
                <MetricValue
                  label="前三类别占比"
                  value={formatPercent(top3Share)}
                  tone={tone}
                />
                <MetricValue
                  label="近12月波动"
                  value={
                    volatility === undefined
                      ? '暂无'
                      : `${volatility.toFixed(2)}%`
                  }
                  tone={tone}
                />
                <MetricValue
                  label="近12月有收入"
                  value={activeMonths > 0 ? `${activeMonths} 个月` : '暂无'}
                  tone={tone}
                />
                <MetricValue
                  label="连续增长"
                  value={
                    growthMonths >= 2 ? `${growthMonths} 个月` : '暂无'
                  }
                  tone={tone}
                />
                <MetricValue
                  label="下月预测"
                  value={
                    forecast === undefined || forecast <= 0
                      ? '暂无'
                      : `+${formatMoney(forecast)}`
                  }
                  tone={tone}
                />
              </div>
              <BreakdownList
                title="所选周期类别"
                groups={item.categories}
                color={tone}
                emptyText="暂无"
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
                color={tone}
                emptyText="暂无"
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
        </>
      )}
    </section>
  )
}

function ChannelComparisonChart({
  trend,
  sources,
}: {
  trend: SideIncomeStatistics['monthlyTrend']
  sources: SideIncomeStatistics['sources']
}) {
  const points = trend.slice(-12)
  if (points.length === 0) {
    return <p className="analytics-empty">暂无</p>
  }
  const maxAmount = Math.max(
    1,
    ...points.flatMap((point) =>
      sources.map(({ source }) => point.sources[source.id] ?? 0),
    ),
  )

  return (
    <div className="channel-compare-scroll">
      <div
        className={`channel-compare-chart${points.length === 1 ? ' is-single' : ''}`}
      >
        {points.map((point) => (
          <div className="channel-compare-group" key={point.month}>
            <div className="channel-compare-bars">
              {sources.map(({ source }) => {
                const amount = point.sources[source.id] ?? 0
                return (
                  <i
                    key={source.id}
                    className={`channel-compare-bar ${sourceColorClass(source.id)}`}
                    style={{
                      height: `${Math.max(2, (amount / maxAmount) * 100)}%`,
                    }}
                    title={`${point.month} ${source.name} ${formatMoney(amount)}`}
                  />
                )
              })}
            </div>
            <span className="channel-compare-month">
              {Number(point.month.slice(5))}月
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// 近 3 个月加权预测下月收入（越近的月份权重越高）
function weightedForecast(values: number[]): number | undefined {
  const recent = values.slice(-3)
  if (recent.length === 0) return undefined
  const weights =
    recent.length === 1 ? [1] : recent.length === 2 ? [1, 2] : [1, 2, 3]
  const weighted = recent.reduce(
    (total, value, index) => total + value * weights[index],
    0,
  )
  const totalWeight = weights.reduce((total, weight) => total + weight, 0)
  return weighted / totalWeight
}

function categoryConcentration(groups: StatisticsGroup[] | undefined) {
  const sorted = (groups ?? [])
    .filter((group) => group.amount > 0)
    .sort((left, right) => right.amount - left.amount)
  const total = sorted.reduce((sum, group) => sum + group.amount, 0)
  if (total <= 0) {
    return {
      topCategory: undefined,
      topShare: undefined,
      top3Share: undefined,
    }
  }
  return {
    topCategory: sorted[0],
    topShare: (sorted[0].amount / total) * 100,
    top3Share:
      (sorted
        .slice(0, 3)
        .reduce((sum, group) => sum + group.amount, 0) /
        total) *
      100,
  }
}

const YEAR_REPORT_OPTION_COUNT = 6

export function YearlyReportPage({ showEmoji }: InsightsPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const currentYear = Number(getCurrentLocalDate().slice(0, 4))
  const today = getCurrentLocalDate()
  const [year, setYear] = useState(currentYear)
  const [statistics, setStatistics] = useState<OverviewStatistics>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const yearOptions = Array.from(
    { length: YEAR_REPORT_OPTION_COUNT },
    (_, index) => currentYear - index,
  )
  const startDate = `${year}-01-01`
  // 未满一年（当前年份）时统计截止到当天
  const endDate = year === currentYear ? today : `${year}-12-31`

  useEffect(() => {
    let active = true
    // 当前年份与去年同期等长对比；历史年份为严格整年对整年
    const comparisonEndDate =
      year === currentYear ? shiftYearDate(endDate, -1) : `${year - 1}-12-31`
    getOverviewStatistics(
      'custom',
      { startDate, endDate },
      undefined,
      undefined,
      { startDate: `${year - 1}-01-01`, endDate: comparisonEndDate },
    )
      .then((current) => {
        if (!active) return
        setStatistics(current)
        setLoadError('')
      })
      .catch((cause: unknown) => {
        if (!active) return
        setStatistics(undefined)
        setLoadError(cause instanceof Error ? cause.message : '年度统计读取失败')
      })
    return () => {
      active = false
    }
  }, [year, startDate, endDate, currentYear, refresh])

  const openBills = (filters: BillNavigationFilters) =>
    navigateToBills(navigate, location.pathname, location.search, filters)

  const incomeYoy = statistics?.incomeChangeRate
  const expenseYoy = statistics?.expenseChangeRate

  return (
    <section aria-labelledby="yearly-report-title" className="insights-page">
      <PageHeader
        title="年度报告"
        titleId="yearly-report-title"
        subtitle="回顾每一年的收支与结构"
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />
      <label className="category-statistics-picker">
        选择年份
        <select
          aria-label="选择年份"
          onChange={(event) => setYear(Number(event.currentTarget.value))}
          value={year}
        >
          {yearOptions.map((option) => (
            <option key={option} value={option}>
              {option} 年
            </option>
          ))}
        </select>
      </label>

      {loadError ? (
        <LoadError
          message={loadError}
          onRetry={() => setRefresh((version) => version + 1)}
        />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">
          正在整理年度数据…
        </div>
      ) : (
        <>
          <section className="card insights-summary" aria-label="年度概览">
            <div className="insights-summary-main">
              <span className="supporting-text">{year} 年结余</span>
              <strong
                className={
                  statistics.balance >= 0 ? 'income-text' : 'expense-text'
                }
              >
                {formatSignedMoney(statistics.balance)}
              </strong>
            </div>
            <div className="insights-summary-grid">
              <SummaryMetric label="年收入" amount={statistics.income} type="income" />
              <SummaryMetric label="年支出" amount={statistics.expense} type="expense" />
            </div>
            <div className="insights-comparison-grid">
              <ComparisonMetric
                label="收入同比"
                value={formatChange(incomeYoy)}
                tone={comparisonTone('income', incomeYoy)}
              />
              <ComparisonMetric
                label="支出同比"
                value={formatChange(expenseYoy)}
                tone={comparisonTone('expense', expenseYoy)}
              />
              <ComparisonMetric
                label="支出 / 收入"
                value={formatPercent(statistics.expenseIncomeRatio)}
                tone="expense"
              />
            </div>
            {year === currentYear && (
              <p className="supporting-text yearly-report-cutoff">
                数据截至 {endDate}（未满整年）
              </p>
            )}
          </section>

          <MonthlyBalanceLineCard
            data={statistics.monthlyTrend}
            title={`${year} 年月度收支`}
            tag={`${statistics.monthlyTrend.length} 个月`}
          />

          <SectionHeading
            title="支出分类 Top 5"
            detail={`共 ${statistics.expenseCategories.length} 项`}
          />
          <section className="card analytics-card">
            <BreakdownList
              groups={statistics.expenseCategories.slice(0, 5)}
              color="expense"
              emptyText="暂无"
              onSelect={(group) =>
                openBills({
                  type: 'expense',
                  categoryId: group.id,
                  startDate,
                  endDate,
                })
              }
            />
          </section>

          <SectionHeading
            title="收入分类 Top 5"
            detail={`共 ${statistics.incomeCategories.length} 项`}
          />
          <section className="card analytics-card">
            <BreakdownList
              groups={statistics.incomeCategories.slice(0, 5)}
              color="income"
              emptyText="暂无"
              onSelect={(group) =>
                openBills({
                  type: 'income',
                  categoryId: group.id,
                  startDate,
                  endDate,
                })
              }
            />
          </section>

          <SectionHeading title="收入渠道" detail="按渠道汇总" />
          <section className="card analytics-card">
            <BreakdownList
              groups={statistics.incomeSources.slice(0, 5)}
              color="income"
              emptyText="暂无"
              onSelect={(group) =>
                openBills({
                  type: 'income',
                  sourceId: group.id,
                  startDate,
                  endDate,
                })
              }
            />
          </section>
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
          <section
            className={`card insights-summary category-statistics-summary ${statistics.category.type}-summary-card`}
          >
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
                    ? '暂无'
                    : formatCategoryMoney(
                        statistics.averageAmount,
                        statistics.category.type,
                      )
                }
                tone={statistics.category.type}
              />
              <ComparisonMetric
                label="日均金额"
                value={formatCategoryMoney(
                  statistics.dailyAverage,
                  statistics.category.type,
                )}
                tone={statistics.category.type}
              />
            </div>
            <div className="insights-comparison-grid expense-comparison-grid">
              <ComparisonMetric
                label="较上期金额"
                value={formatSignedMoney(
                  statistics.total - statistics.previousTotal,
                )}
                tone={comparisonTone(
                  statistics.category.type,
                  statistics.total - statistics.previousTotal,
                )}
              />
              <ComparisonMetric
                label="较上期变化"
                value={formatChange(statistics.changeRate)}
                tone={comparisonTone(
                  statistics.category.type,
                  statistics.changeRate,
                )}
              />
            </div>
          </section>

          <SectionHeading
            title="分类趋势"
            detail={`按${trendGranularityLabel(statistics.trendGranularity)}统计`}
          />
          <section className="card analytics-card">
            {statistics.count === 0 ? (
              <EmptyChart text="暂无" />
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

function usePeriodControls(
  defaultRange: StatisticsRange = 'month',
): PeriodControls {
  const [searchParams, setSearchParams] = useSearchParams()
  const searchKey = searchParams.toString()
  const range = parseRange(searchParams.get('range'), defaultRange)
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
    // 首次切到「自定义」时给出默认区间（本月 1 日至今天），避免出现无效区间
    if (value === 'custom') {
      if (!next.get('startDate')) next.set('startDate', defaultStart)
      if (!next.get('endDate')) next.set('endDate', defaultEnd)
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
      {controls.range === 'custom' && (
        <form className="custom-range-form" onSubmit={controls.applyCustomRange}>
          <label>
            开始日期
            <input
              aria-label="开始日期"
              onChange={(event) =>
                controls.setCustomStartDate(event.currentTarget.value)
              }
              type="date"
              value={controls.customStartDate}
            />
          </label>
          <label>
            结束日期
            <input
              aria-label="结束日期"
              onChange={(event) =>
                controls.setCustomEndDate(event.currentTarget.value)
              }
              type="date"
              value={controls.customEndDate}
            />
          </label>
          <button className="secondary-button" type="submit">
            应用
          </button>
        </form>
      )}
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

function MonthlyBalanceLineCard({
  data,
  title = '月度收支曲线',
  tag = '近6个月',
}: {
  data: MonthTrendPoint[]
  title?: string
  tag?: string
}) {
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
          <h3 className="monthly-balance-title">{title}</h3>
          <span className="monthly-balance-tag">{tag}</span>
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

type MetricTone =
  | 'income'
  | 'expense'
  | 'warning'
  | 'wechat'
  | 'zhihu'
  | 'neutral'

// 比较类指标：收入上涨、支出下降记为正向（绿色），反之为负向（红色）。
function comparisonTone(
  type: TransactionType,
  value: number | undefined,
): MetricTone {
  if (value === undefined || value === 0) return 'neutral'
  const positive = value > 0
  if (type === 'expense') return positive ? 'expense' : 'income'
  return positive ? 'income' : 'expense'
}

function comparisonToneClass(
  type: TransactionType,
  value: number | undefined,
): string {
  const tone = comparisonTone(type, value)
  return tone === 'neutral' ? '' : `${tone}-text`
}

function ComparisonMetric({
  label,
  value,
  tone = 'neutral',
}: {
  label: string
  value: string
  tone?: MetricTone
}) {
  const isEmpty = value === '暂无' || value === '未设置'
  const toneClass = isEmpty || tone === 'neutral' ? '' : `${tone}-text`

  return (
    <div className={`comparison-metric${isEmpty ? ' comparison-metric-empty' : ''}`}>
      <span className="supporting-text">{label}</span>
      <strong className={toneClass || undefined}>{value}</strong>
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
  if (range === 'day' || range === 'custom') {
    // 本日 / 自定义：横轴为支出分类，纵轴为该分类支出合计
    points = statistics.expenseCategories.map((group) => ({
      label: group.name,
      startDate: statistics.period.startDate,
      endDate: statistics.period.endDate,
      amount: group.amount,
      categoryId: group.id,
    }))
  } else if (range === 'week') {
    // 本周：横轴为周一至周日，纵轴为每天支出合计
    points = statistics.dailyExpenseTrend.map(({ date, amount }) => ({
      label: weekdayLabel(date),
      startDate: date,
      endDate: date,
      amount,
    }))
  } else if (range === 'month') {
    // 本月：横轴为 1-10 / 11-20 / 21-月底
    points = statistics.tenDayExpenseTrend
  } else if (range === 'year') {
    // 本年：横轴为 1 月至 12 月
    points = statistics.yearlyExpenseTrend
  } else if (range === '1-month') {
    // 滚动周期兜底：按日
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
    return <EmptyChart text="暂无" />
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
  if (range === 'day') return '每日支出'
  if (range === 'week') return '每周支出'
  if (range === 'month') return '每月支出'
  if (range === 'year') return '每年支出'
  if (range === 'custom') return '分类支出'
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

function isIncomeGroupKey(value: string): value is IncomeCategoryGroup {
  return incomeGroupMeta.some(({ group }) => group === value)
}

function IncomeGroupSelector({
  selected,
  sources,
  onChange,
}: {
  selected: string
  sources: IncomeSource[]
  onChange: (value: string) => void
}) {
  return (
    <label className="category-statistics-picker">
      选择分类查看详细统计
      <select
        aria-label="收入分类"
        onChange={(event) => onChange(event.currentTarget.value)}
        value={selected}
      >
        <option value="all">💰 全部收入</option>
        {incomeGroupMeta.map(({ group, label, emoji }) => (
          <option key={group} value={group}>
            {emoji} {label}
          </option>
        ))}
        {sources.map((source) => (
          <option key={source.id} value={source.id}>
            {source.icon} {source.name}
          </option>
        ))}
      </select>
    </label>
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
        <p className="empty-text">暂无</p>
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
  color: 'income' | 'expense' | 'wechat' | 'zhihu'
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
            aria-label={`${group.name}，${formatMoney(group.amount)}，${group.count} 笔，查看账单`}
            className="breakdown-row"
            key={group.id}
            onClick={() => onSelect(group)}
            type="button"
          >
            <span className="breakdown-icon" aria-hidden="true">{group.icon}</span>
            <span className="breakdown-content">
              <span className="breakdown-label">
                <strong>{group.name}</strong>
                <small>{group.count} 笔</small>
              </span>
              <i className="breakdown-bar-track">
                <b className={`${color}-fill`} style={{ width: `${group.share ?? 0}%` }} />
              </i>
            </span>
            <strong className={`${color}-text`}>
              {color === 'expense' ? '-' : '+'}{formatMoney(group.amount)}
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
    return <EmptyChart text="暂无" />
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

function MetricValue({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: MetricTone
}) {
  const toneClass = tone && tone !== 'neutral' ? `${tone}-text` : ''

  return (
    <div className="channel-metric">
      <span className="supporting-text">{label}</span>
      <strong className={toneClass || undefined}>{value}</strong>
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

function parseRange(
  value: string | null,
  fallback: StatisticsRange = 'month',
): StatisticsRange {
  const valid: StatisticsRange[] = [
    'day', 'week', 'month', 'year', 'custom',
    '1-month', '3-months', '6-months', '12-months', '24-months',
  ]
  if (value && valid.includes(value as StatisticsRange)) return value as StatisticsRange
  return fallback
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
  return value === undefined ? '暂无' : `${value.toFixed(2)}%`
}

function formatChange(value: number | undefined): string {
  if (value === undefined) return '暂无'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}

// 将日期按年平移，用于同比区间计算（2 月 29 日回退到 2 月 28 日）
function shiftYearDate(date: string, years: number): string {
  const [year, month, day] = date.split('-').map(Number)
  const target = new Date(Date.UTC(year + years, month - 1, day))
  if (target.getUTCMonth() !== month - 1) {
    target.setUTCDate(0)
  }
  return target.toISOString().slice(0, 10)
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
  const controls = usePeriodControls('1-month')
  const [statistics, setStatistics] = useState<OverviewStatistics>()
  const [targetProgress, setTargetProgress] = useState<IncomeTargetProgress>()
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
          setLoadError(cause instanceof Error ? cause.message : '收入统计读取失败')
        }
      })
    return () => {
      active = false
    }
  }, [controls.range, startDate, endDate, refresh])

  // 本月总收入目标（与副业目标一致，按自然月统计）
  useEffect(() => {
    let active = true
    getIncomeTargetProgress(getCurrentLocalMonth(), 'total')
      .then((progress) => {
        if (active) setTargetProgress(progress)
      })
      .catch(() => {
        if (active) setTargetProgress(undefined)
      })
    return () => {
      active = false
    }
  }, [refresh])

  const totalIncome = statistics?.income ?? 0
  const highestMonth = statistics?.highestIncomeMonth
  const targetAmount = targetProgress?.targetAmount ?? 0
  const targetRate = targetProgress?.completionRate ?? 0

  // Build 4 fixed channel groups by aggregating incomeCategories via incomeGroup
  const INCOME_GROUPS: Array<{
    key: 'basic' | 'wechat' | 'zhihu' | 'other'
    name: string
    icon: string
    color: string
  }> = [
    { key: 'basic', name: '基础收入', icon: '💼', color: '#10b981' },
    { key: 'wechat', name: '公众号', icon: '📣', color: '#16A34A' },
    { key: 'zhihu', name: '知乎平台', icon: '✒️', color: '#2563EB' },
    { key: 'other', name: '其他收入', icon: '🧩', color: '#7C3AED' },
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
        title="总收入分析"
        subtitle={`${periodLabel(controls.range)}总收入`}
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />
      <PeriodSelector controls={controls} options={INSIGHT_PERIOD_OPTIONS} />
      {loadError ? (
        <LoadError message={loadError} onRetry={() => setRefresh((v) => v + 1)} />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">正在整理收入…</div>
      ) : (
        <>
          {/* 所选周期收入总额 */}
          <section className="card income-total-card income-summary-card">
            <span className="supporting-text">{periodLabel(controls.range)}收入总额</span>
            <strong className="income-total-amount">{formatMoney(totalIncome)}</strong>
            {highestMonth && statistics && (
              <span className="income-total-sub">
                最高月份：{highestMonth.month.slice(5)}月 · 年度累计 {formatMoney(statistics.yearToDateIncome)}
              </span>
            )}
          </section>

          {/* 本月总收入目标 */}
          {targetAmount > 0 && (
            <section className="card side-target-card">
              <div className="side-target-row">
                <span className="side-target-label">本月总收入目标 {formatMoney(targetAmount)}</span>
                <span className="side-target-rate">完成度 {targetRate.toFixed(2)}%</span>
              </div>
              <div className="side-target-bar-wrap">
                <div
                  className="side-target-bar"
                  style={{ width: `${Math.min(100, targetRate)}%` }}
                />
              </div>
              <div className="side-target-foot">
                <span>已完成 +{formatMoney(targetProgress?.actualAmount ?? 0)}</span>
                <span>
                  {targetRate >= 100
                    ? `超额 +${formatMoney((targetProgress?.actualAmount ?? 0) - targetAmount)}`
                    : `还差 ${formatMoney(Math.max(0, targetAmount - (targetProgress?.actualAmount ?? 0)))}`}
                </span>
              </div>
            </section>
          )}

          {/* 收入渠道占比 */}
          <section className="card income-chart-card">
            <h3 className="income-chart-title">收入渠道占比</h3>
            <div className="income-donut-wrap">
              <IncomeDonutChart
                data={donutData}
                centerLabel={`${periodLabel(controls.range)}收入`}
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
  const controls = usePeriodControls('1-month')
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
        title="总支出分析"
        subtitle={`${periodLabel(controls.range)}总支出`}
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />
      <PeriodSelector controls={controls} options={INSIGHT_PERIOD_OPTIONS} />
      {loadError ? (
        <LoadError message={loadError} onRetry={() => setRefresh((v) => v + 1)} />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">正在整理支出…</div>
      ) : (
        <>
          {/* 所选周期支出总额 */}
          <section className="card expense-total-card expense-summary-card">
            <div className="expense-total-left">
              <span className="supporting-text">{periodLabel(controls.range)}支出</span>
              <strong className="expense-total-amount">{formatMoney(expense)}</strong>
              <span className="expense-total-sub">笔数 {expenseCount}</span>
            </div>
            <div className="expense-total-right">
              <span className="supporting-text">日均</span>
              <strong className="expense-total-sub-strong">{formatMoney(avgDaily)}</strong>
              <span className="expense-total-sub">
                单笔最高 {highestAmount > 0 ? formatMoney(highestAmount) : '暂无'}
              </span>
            </div>
          </section>

          {/* 分类金额排名 */}
          <section className="card expense-rank-card">
            <h3 className="income-chart-title">分类金额排名</h3>
            {topCategories.length === 0 ? (
              <p className="analytics-empty">暂无</p>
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
            <h3 className="income-chart-title">{periodLabel(controls.range)}支出趋势</h3>
            {dailyPoints.length === 0 ? (
              <p className="analytics-empty">暂无</p>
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
  { group: 'wechat' as const, name: '公众号', color: '#16A34A' },
  { group: 'zhihu' as const, name: '知乎平台', color: '#2563EB' },
  { group: 'other' as const, name: '其他收入', color: '#7C3AED' },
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
  const controls = usePeriodControls('1-month')
  const [statistics, setStatistics] = useState<SideIncomeStatistics>()
  const [targetProgress, setTargetProgress] = useState<IncomeTargetProgress>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const startDate = controls.customRange?.startDate
  const endDate = controls.customRange?.endDate

  useEffect(() => {
    let active = true
    Promise.all([
      getSideIncomeStatistics(
        controls.range,
        startDate && endDate ? { startDate, endDate } : undefined,
      ),
      getIncomeTargetProgress(getCurrentLocalMonth(), 'side'),
    ])
      .then(([result, progress]) => {
        if (active) {
          setStatistics(result)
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
  }, [controls.range, startDate, endDate, refresh])

  // ===== 所选周期 incomeGroups → 提取副业三渠道 =====
  const periodIncomeGroups = statistics?.incomeGroups ?? []
  // 副业三渠道 = wechat + zhihu + other
  const totalSideIncome = periodIncomeGroups
    .filter((g) => SIDE_INCOME_CHANNELS.some((c) => c.group === g.id))
    .reduce((s, g) => s + g.amount, 0)

  const channelAmounts = SIDE_INCOME_CHANNELS.map((ch) => {
    const g = periodIncomeGroups.find((g) => g.id === ch.group)
    return { ...ch, amount: g?.amount ?? 0 }
  })

  // ===== 所选周期 monthlyTrend → 按 incomeGroup 聚合 =====
  const rawMonthlyTrend = statistics?.monthlyTrend ?? []
  const trendByGroup = rawMonthlyTrend.map((m) => {
    const byGroup: Record<SideIncomeGroup, number> = { wechat: 0, zhihu: 0, other: 0 }
    for (const [sid, amt] of Object.entries(m.sources)) {
      byGroup[mapSourceToSideGroup(sid)] += amt
    }
    return { month: m.month, ...byGroup }
  })

  // ===== 本月 vs 上月副业收入变化率（百分数）=====
  const monthChangeRate = statistics?.monthChangeRate

  // ===== 月度目标 =====
  const targetAmount = targetProgress?.targetAmount ?? 0
  const targetRate = targetProgress?.completionRate ?? 0

  return (
    <section className="insights-page insights-container">
      <PageHeader
        title="副业收入分析"
        subtitle={`${periodLabel(controls.range)}副业收入统计`}
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />
      <PeriodSelector controls={controls} options={INSIGHT_PERIOD_OPTIONS} />
      {loadError ? (
        <LoadError message={loadError} onRetry={() => setRefresh((v) => v + 1)} />
      ) : !statistics ? (
        <div className="card insights-loading" aria-live="polite">正在整理副业收入…</div>
      ) : (
        <>
          {/* 所选周期副业收入：公众号 + 知乎 + 其他 三项之和 */}
          <section className="card side-total-card income-summary-card">
            <span className="supporting-text">{periodLabel(controls.range)}副业收入</span>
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
                较上月 {formatChange(monthChangeRate)}
              </span>
            )}
          </section>

          {/* 三渠道收入趋势（所选周期） */}
          <section className="card side-trend-card">
            <div className="side-trend-header">
              <h3 className="income-chart-title">三渠道收入趋势</h3>
              <span className="side-trend-range">{trendByGroup.length} 个月</span>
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
              <p className="analytics-empty">暂无</p>
            ) : (
              <div className="income-donut-wrap">
                <IncomeDonutChart
                  data={channelAmounts.map((c) => ({
                    label: c.name,
                    value: c.amount,
                    icon: undefined,
                    color: c.color,
                  }))}
                  centerLabel={`${periodLabel(controls.range)}副业`}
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
                <span className="side-target-label">本月副业目标 {formatMoney(targetAmount)}</span>
                <span className="side-target-rate">完成度 {targetRate.toFixed(2)}%</span>
              </div>
              <div className="side-target-bar-wrap">
                <div
                  className="side-target-bar"
                  style={{ width: `${Math.min(100, targetRate)}%` }}
                />
              </div>
              <div className="side-target-foot">
                <span>已完成 +{formatMoney(targetProgress?.actualAmount ?? 0)}</span>
                <span>
                  {targetRate >= 100
                    ? `超额 +${formatMoney((targetProgress?.actualAmount ?? 0) - targetAmount)}`
                    : `还差 ${formatMoney(Math.max(0, targetAmount - (targetProgress?.actualAmount ?? 0)))}`}
                </span>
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
  const dashArrays = ['', '8 4', '3 3']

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
                strokeWidth={3}
                strokeDasharray={dashArrays[ci] || ''}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {ch.points.map((v, i) => {
                if (v <= 0) return null
                const { x, y } = toXY(i, v)
                return <circle key={`${ch.group}-${i}`} cx={x} cy={y} r={3.5} fill={ch.color} />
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
