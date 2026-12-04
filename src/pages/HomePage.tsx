import { useEffect, useState } from 'react'
import { ArrowRight, Plus, Sprout } from 'lucide-react'
import type { HomeDashboardData } from '../services/transactionService'
import {
  INCOME_GROUP_META,
  getIncomeTargetProgress,
  type IncomeTargetProgress,
} from '../services/statisticsService'
import {
  getCurrentLocalMonth,
  getHomeDashboard,
} from '../services/transactionService'
import { categoryIcon } from '../utils/categoryIcon'
import QuickRecordPanel from '../components/QuickRecordPanel'

interface HomePageProps {
  showEmoji: boolean
  onToast: (message: string) => void
  onViewAll: () => void
  onOpenBill: (transactionId: string) => void
}

function HomePage({
  showEmoji,
  onToast,
  onViewAll,
  onOpenBill,
}: HomePageProps) {
  const [dashboard, setDashboard] = useState<HomeDashboardData>()
  const [totalProgress, setTotalProgress] = useState<IncomeTargetProgress>()
  const [sideProgress, setSideProgress] = useState<IncomeTargetProgress>()
  const [loadError, setLoadError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [recordPanelOpen, setRecordPanelOpen] = useState(false)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [month] = useState(getCurrentLocalMonth)
  const [dateTitle] = useState(() => {
    const now = new Date()
    const weekdays = ['日', '一', '二', '三', '四', '五', '六']
    return `${now.getMonth() + 1}月${now.getDate()}日 周${weekdays[now.getDay()]}`
  })

  useEffect(() => {
    let active = true
    Promise.all([
      getHomeDashboard(month),
      getIncomeTargetProgress(month, 'total'),
      getIncomeTargetProgress(month, 'side'),
    ])
      .then(([data, total, side]) => {
        if (active) {
          setDashboard(data)
          setTotalProgress(total)
          setSideProgress(side)
          setLoadError('')
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setLoadError(
            cause instanceof Error ? cause.message : '读取首页账单失败，请重试',
          )
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [month, refreshVersion])

  return (
    <section aria-labelledby="home-title">
      <header className="page-header">
        <div>
          <h1 className="page-title">{dateTitle}</h1>
          <p className="page-subtitle">简单记账，清晰生活</p>
        </div>
        <div className="avatar" aria-label="简账个人中心">
          {showEmoji ? <span aria-hidden="true">🌿</span> : <Sprout aria-hidden="true" />}
        </div>
      </header>

      <SummaryCard
        balance={dashboard?.balance ?? 0}
        expense={dashboard?.expenseAmount ?? 0}
        income={dashboard?.incomeAmount ?? 0}
        totalTarget={dashboard?.totalIncomeTargetAmount}
        totalTargetActual={totalProgress?.actualAmount}
        sideTarget={dashboard?.sideIncomeTargetAmount}
        sideTargetActual={sideProgress?.actualAmount}
      />

      <button
        className="primary-button record-button"
        onClick={() => setRecordPanelOpen(true)}
        type="button"
      >
        <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
        记一笔
      </button>

      <div className="section-heading">
        <h2 id="home-title">最近账单</h2>
        <button
          className="text-button"
          onClick={onViewAll}
          type="button"
        >
          查看全部 <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>

      {loadError ? (
        <section className="card home-load-error" role="alert">
          <p>首页数据加载失败：{loadError}</p>
          <button
            className="secondary-button"
            onClick={() => {
              setIsLoading(true)
              setLoadError('')
              setRefreshVersion((version) => version + 1)
            }}
            type="button"
          >
            重试
          </button>
        </section>
      ) : isLoading ? (
        <section className="card home-loading" aria-live="polite">
          正在读取本地账单…
        </section>
      ) : dashboard && dashboard.recentTransactions.length > 0 ? (
        <section className="card recent-transactions" aria-label="最近账单列表">
          {dashboard.recentTransactions.map(
            ({ transaction, category, incomeSource }) => (
              <button
                aria-label={`查看${category.name}账单`}
                className="transaction-row"
                key={transaction.id}
                onClick={() => onOpenBill(transaction.id)}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className={`transaction-category-icon ${transaction.type}`}
                >
                  {categoryIcon(category.id, category.icon, showEmoji, 20)}
                </span>
                <div className="transaction-description">
                  <div className="transaction-title-row">
                    <h3>{category.name}</h3>
                    {transaction.type === 'income' &&
                      (incomeSource || category.incomeGroup) && (
                        <span className="transaction-source">
                          {incomeSource?.name ??
                            INCOME_GROUP_META[category.incomeGroup ?? 'other'].name}
                        </span>
                      )}
                  </div>
                  <p>
                    {transaction.note || '—'}
                    <span aria-hidden="true"> · </span>
                    {transaction.transactionDate}
                    {transaction.transactionTime
                      ? ` ${transaction.transactionTime}`
                      : ''}
                  </p>
                </div>
                <strong className={`transaction-amount ${transaction.type}`}>
                  {transaction.type === 'income' ? '+' : '−'}¥
                  {formatCents(transaction.amount)}
                </strong>
              </button>
            ),
          )}
        </section>
      ) : (
        <section className="card empty-card" aria-label="最近账单空状态">
          <div className="empty-illustration" aria-hidden="true">
            {showEmoji ? <span>🌱</span> : <Sprout size={48} strokeWidth={1.5} />}
          </div>
          <h3>
            {showEmoji ? '还没有账单，记下第一笔吧 🌱' : '还没有账单，记下第一笔吧'}
          </h3>
          <p>所有账单数据都保存在你的设备上</p>
          <button
            className="secondary-button"
            onClick={() => setRecordPanelOpen(true)}
            type="button"
          >
            <Plus size={18} aria-hidden="true" />
            记一笔
          </button>
        </section>
      )}

      {recordPanelOpen && (
        <QuickRecordPanel
          onClose={() => setRecordPanelOpen(false)}
          onSaved={() => setRefreshVersion((version) => version + 1)}
          onToast={onToast}
          showEmoji={showEmoji}
        />
      )}
    </section>
  )
}

function SummaryCard({
  income,
  expense,
  balance,
  totalTarget,
  totalTargetActual,
  sideTarget,
  sideTargetActual,
}: {
  income: number
  expense: number
  balance: number
  totalTarget?: number
  totalTargetActual?: number
  sideTarget?: number
  sideTargetActual?: number
}) {
  const rateInfo = calculateSavingsRate(income, balance)
  // 总收入目标完成进度：退款计入收入，但不计入完成额
  const targetBase = totalTargetActual ?? income
  const totalPct =
    totalTarget && totalTarget > 0 ? (targetBase / totalTarget) * 100 : undefined
  // 副业目标完成进度：仅统计公众号与知乎平台收入
  const sidePct =
    sideTarget && sideTarget > 0 && sideTargetActual !== undefined
      ? (sideTargetActual / sideTarget) * 100
      : undefined
  return (
    <section className="summary-card" aria-label="本月收支总览">
      <div className="summary-header">
        <div className="summary-balance-block">
          <p className="summary-label">本月结余</p>
          <p
            className={`summary-balance ${
              balance < 0 ? 'summary-balance-negative' : 'summary-balance-positive'
            }`}
          >
            <span className="currency">{balance < 0 ? '−¥' : '¥'}</span>
            {formatCents(Math.abs(balance))}
          </p>
        </div>
        <div className="summary-rate-block">
          <p className="summary-label">{rateInfo.label}</p>
          <p
            className={`summary-rate-value ${
              balance < 0 ? 'summary-rate-negative' : 'summary-rate-positive'
            }`}
          >
            {rateInfo.value}
          </p>
        </div>
      </div>
      <div className="summary-divider" />
      <div className="summary-grid">
        <div>
          <p className="summary-label">本月收入</p>
          <p className="summary-value summary-income-value">¥{formatCents(income)}</p>
        </div>
        <div>
          <p className="summary-label">本月支出</p>
          <p className="summary-value summary-expense-value">¥{formatCents(expense)}</p>
        </div>
        <div>
          <p className="summary-label">总收入目标</p>
          <p className="summary-value summary-income-value">
            {totalTarget ? (
              <>¥{formatCents(totalTarget)}<span className="summary-goal-sub">/月</span></>
            ) : (
              <span className="summary-goal-unset">未设置</span>
            )}
          </p>
          {totalPct !== undefined && (
            <p
              className={`summary-goal-progress${totalPct >= 100 ? ' is-done' : ''}`}
            >
              完成 {totalPct.toFixed(2)}%
            </p>
          )}
        </div>
        <div>
          <p className="summary-label">副业目标</p>
          <p className="summary-value summary-income-value">
            {sideTarget ? (
              <>¥{formatCents(sideTarget)}<span className="summary-goal-sub">/月</span></>
            ) : (
              <span className="summary-goal-unset">未设置</span>
            )}
          </p>
          {sidePct !== undefined && (
            <p
              className={`summary-goal-progress${sidePct >= 100 ? ' is-done' : ''}`}
            >
              完成 {sidePct.toFixed(2)}%
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

function calculateSavingsRate(
  income: number,
  balance: number,
): { label: string; value: string } {
  if (income <= 0) {
    return { label: '收支比', value: '—' }
  }
  const rate = (balance / income) * 100
  const absRate = Math.abs(rate)
  const label = balance >= 0 ? '节省率' : '超支率'
  if (absRate >= 999.5) {
    return { label, value: '≥999.00%' }
  }
  return { label, value: `${absRate.toFixed(2)}%` }
}

function formatCents(amount: number): string {
  const absoluteAmount = Math.abs(amount)
  const yuan = Math.floor(absoluteAmount / 100)
  const cents = String(absoluteAmount % 100).padStart(2, '0')
  return `${yuan.toLocaleString('zh-CN')}.${cents}`
}

export default HomePage
