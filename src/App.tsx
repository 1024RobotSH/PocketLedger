import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  CircleDollarSign,
  CircleUserRound,
  Database,
  House,
  Info,
  Leaf,
  RefreshCw,
  Repeat2,
  Settings,
  Smartphone,
  Tags,
  Target,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import { InsightThresholdSettings } from './components/InsightThresholdSettings'
import {
  HashRouter,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import BackupPage from './pages/BackupPage'
import BillsPage from './pages/BillsPage'
import HomePage from './pages/HomePage'
import IncomeTargetPage from './pages/IncomeTargetPage'
import InsightsRulesPage from './pages/InsightsRulesPage'
import {
  CategoryStatisticsPage,
  ChannelPerformancePage,
  ExpenseAnalysisPage,
  ExpensePage,
  IncomeAnalysisPage,
  InsightsPage,
  SideIncomeAnalysisPage,
  SideIncomePage,
  YearlyReportPage,
} from './pages/InsightsPage'
import RecycleBinPage from './pages/RecycleBinPage'
import { database } from './database/db'
import {
  checkTransactionAnomaly,
  dismissBackupReminder,
  dismissTransactionAnomaly,
  getBackupReminderState,
  type TransactionAnomalyState,
} from './services/reliabilityService'
import { SettingsRepository } from './repositories/settingsRepository'
import { IncomeTargetRepository } from './repositories/incomeTargetRepository'
import { getCurrentLocalMonth } from './services/transactionService'
import {
  getConsumptionInsights,
  type InsightItem,
  type InsightRuleId,
} from './services/insightService'
import './App.css'

const CategoryManagementPage = lazy(
  () => import('./pages/CategoryManagementPage'),
)
const IncomeSourceManagementPage = lazy(
  () => import('./pages/IncomeSourceManagementPage'),
)

function App() {
  return (
    <HashRouter>
      <AppShell />
    </HashRouter>
  )
}

function AppShell() {
  const navigate = useNavigate()
  const location = useLocation()
  const [showEmoji, setShowEmoji] = useState(true)
  const [notice, setNotice] = useState('')
  const [anomaly, setAnomaly] = useState<TransactionAnomalyState>()
  const settingsRepository = useState(() => new SettingsRepository())[0]

  useEffect(() => {
    let active = true
    settingsRepository
      .get('showEmoji')
      .then((storedEmoji) => {
        if (!active) return
        if (typeof storedEmoji === 'boolean') {
          setShowEmoji(storedEmoji)
        }
      })
      .catch(() => {
        setNotice('设置读取失败，已使用默认值')
      })
    return () => {
      active = false
    }
  }, [settingsRepository])

  const changeShowEmoji = (value: boolean) => {
    setShowEmoji(value)
    void settingsRepository.set('showEmoji', value).catch(() => {
      setNotice('表情设置保存失败')
    })
  }

  useEffect(() => {
    let active = true
    checkTransactionAnomaly(database)
      .then((result) => {
        if (active && result.visible) setAnomaly(result)
      })
      .catch(() => {
        // 启动异常检测失败不影响应用正常使用；后续操作仍会保留具体错误提示。
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = 'light'
  }, [])

  useEffect(() => {
    if (!notice) return

    const timeout = window.setTimeout(() => setNotice(''), 2800)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    const state =
      typeof location.state === 'object' && location.state !== null
        ? (location.state as { restoreScrollY?: unknown })
        : undefined
    if (typeof state?.restoreScrollY === 'number') {
      window.scrollTo(0, state.restoreScrollY)
    }
  }, [location.key, location.state])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <DesktopNavigation showEmoji={showEmoji} />
      <div className="app-column">
        <main className="page-content" id="main-content">
          <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  showEmoji={showEmoji}
                  onToast={setNotice}
                  onViewAll={() =>
                    navigate('/bills?from=/', {
                      state: { sourceScrollY: window.scrollY },
                    })
                  }
                  onOpenBill={(transactionId) =>
                    navigate(
                      `/bills?from=/&transactionId=${encodeURIComponent(transactionId)}`,
                      { state: { sourceScrollY: window.scrollY } },
                    )
                  }
                />
              }
            />
            <Route
              path="/expenses"
              element={<ExpensePage showEmoji={showEmoji} />}
            />
            <Route
              path="/income-analysis"
              element={<IncomeAnalysisPage showEmoji={showEmoji} />}
            />
            <Route
              path="/expense-analysis"
              element={<ExpenseAnalysisPage showEmoji={showEmoji} />}
            />
            <Route
              path="/side-income-analysis"
              element={<SideIncomeAnalysisPage showEmoji={showEmoji} />}
            />
            <Route
              path="/channel-performance"
              element={<ChannelPerformancePage showEmoji={showEmoji} />}
            />
            <Route
              path="/income"
              element={<SideIncomePage showEmoji={showEmoji} />}
            />
            <Route
              path="/insights/side-income"
              element={<SideIncomePage showEmoji={showEmoji} />}
            />
            <Route
              path="/category-statistics"
              element={<CategoryStatisticsPage showEmoji={showEmoji} />}
            />
            <Route path="/insights" element={<InsightsPage showEmoji={showEmoji} />} />
            <Route path="/yearly-report" element={<YearlyReportPage showEmoji={showEmoji} />} />
            <Route path="/insight-results" element={<InsightResultPage showEmoji={showEmoji} />} />
            <Route
              path="/profile"
              element={
                <ProfilePage
                  showEmoji={showEmoji}
                />
              }
            />
            <Route
              path="/categories"
              element={
                <Suspense fallback={<PageLoading />}>
                  <CategoryManagementPage showEmoji={showEmoji} />
                </Suspense>
              }
            />
            <Route
              path="/income-sources"
              element={
                <Suspense fallback={<PageLoading />}>
                  <IncomeSourceManagementPage showEmoji={showEmoji} />
                </Suspense>
              }
            />
            <Route path="/backup" element={<BackupPage />} />
            <Route path="/income-targets" element={<IncomeTargetPage />} />
            <Route path="/insights-rules" element={<InsightsRulesPage />} />
            <Route path="/settings" element={<SettingsPage showEmoji={showEmoji} setShowEmoji={changeShowEmoji} />} />
            <Route path="/about" element={<AboutPage showEmoji={showEmoji} />} />
            <Route
              path="/bills"
              element={<BillsPage showEmoji={showEmoji} onToast={setNotice} />}
            />
            <Route
              path="/trash"
              element={
                <RecycleBinPage showEmoji={showEmoji} onToast={setNotice} />
              }
            />
            <Route
              path="*"
              element={
                <HomePage
                  showEmoji={showEmoji}
                  onToast={setNotice}
                  onViewAll={() =>
                    navigate('/bills?from=/', {
                      state: { sourceScrollY: window.scrollY },
                    })
                  }
                  onOpenBill={(transactionId) =>
                    navigate(
                      `/bills?from=/&transactionId=${encodeURIComponent(transactionId)}`,
                      { state: { sourceScrollY: window.scrollY } },
                    )
                  }
                />
              }
            />
          </Routes>
        </main>
        <MobileNavigation showEmoji={showEmoji} />
      </div>
      {anomaly?.visible && (
        <section className="reliability-anomaly-banner" role="alert">
          <p>检测到账单数量异常减少，可能是浏览器清理了本地数据。</p>
          <small>
            {anomaly.previousCount} 笔 → {anomaly.currentCount} 笔
          </small>
          <div>
            <button
              className="secondary-button"
              onClick={() => {
                void dismissTransactionAnomaly(database).finally(() =>
                  setAnomaly(undefined),
                )
              }}
              type="button"
            >
              忽略
            </button>
            <button
              className="primary-button"
              onClick={() => navigate('/backup')}
              type="button"
            >
              从备份恢复
            </button>
          </div>
        </section>
      )}
      {notice && (
        <div className="toast" role="status" aria-live="polite">
          {notice}
        </div>
      )}
    </div>
  )
}

function ProfilePage({
  showEmoji,
}: {
  showEmoji: boolean
}) {
  const navigate = useNavigate()
  const [backupReminderVisible, setBackupReminderVisible] = useState(false)
  const [backupReminderReason, setBackupReminderReason] = useState<
    'never-backed-up' | 'overdue'
  >()

  useEffect(() => {
    let active = true
    getBackupReminderState()
      .then((state) => {
        if (active) {
          setBackupReminderVisible(state.visible)
          setBackupReminderReason(state.reason)
        }
      })
      .catch(() => {
        setBackupReminderVisible(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <section aria-labelledby="profile-title">
      {backupReminderVisible && (
        <section className="backup-reminder-banner" role="note">
          <div>
            <strong>好久没备份啦，导出一份更安心</strong>
            <small>
              {backupReminderReason === 'never-backed-up'
                ? '首次记账已有 7 天，建议导出一份备份'
                : '已超过 1 个月未备份，建议导出数据'}
            </small>
          </div>
          <button
            className="text-button"
            onClick={() => navigate('/backup')}
            type="button"
          >
            立即备份
          </button>
          <button
            aria-label="关闭备份提醒"
            className="backup-reminder-close"
            onClick={() => {
              void dismissBackupReminder().finally(() =>
                setBackupReminderVisible(false),
              )
            }}
            type="button"
          >
            ×
          </button>
        </section>
      )}

      <PageHeader
        title="我的"
        subtitle="本地存储 · 隐私优先"
        showEmoji={showEmoji}
      />

      <section className="card profile-card" aria-labelledby="manage-title">
        <h2 className="card-heading" id="manage-title">
          功能设置
        </h2>
        <ProfileAction
          icon={<Tags aria-hidden="true" />}
          label="分类管理"
          onClick={() => navigate('/categories')}
        />
        <ProfileAction
          icon={<WalletCards aria-hidden="true" />}
          label="收入渠道管理"
          onClick={() => navigate('/income-sources')}
        />
        <ProfileAction
          icon={<TrendingUp aria-hidden="true" />}
          label="渠道表现"
          onClick={() => navigate('/channel-performance')}
        />
        <ProfileAction
          icon={<ChartNoAxesCombined aria-hidden="true" />}
          label="消费洞察规则"
          onClick={() => navigate('/insights-rules')}
        />
      </section>

      <section className="card profile-card" aria-labelledby="system-title">
        <h2 className="card-heading" id="system-title">
          系统设置
        </h2>
        <ProfileAction
          icon={<Database aria-hidden="true" />}
          label="数据备份与恢复"
          onClick={() => navigate('/backup')}
        />
        <ProfileAction
          icon={<Settings aria-hidden="true" />}
          label="基本设置"
          onClick={() => navigate('/settings')}
        />
        <ProfileAction
          icon={<Info aria-hidden="true" />}
          label="关于简账"
          onClick={() => navigate('/about')}
        />
      </section>

      <InsightThresholdSettings />
    </section>
  )
}

function formatYuan(amount: number): string {
  const absoluteAmount = Math.abs(amount)
  const yuan = Math.floor(absoluteAmount / 100)
  const cents = String(absoluteAmount % 100).padStart(2, '0')
  return `${yuan.toLocaleString('zh-CN')}.${cents}`
}

function SettingsPage({
  showEmoji,
  setShowEmoji,
}: {
  showEmoji: boolean
  setShowEmoji: (show: boolean) => void
}) {
  const navigate = useNavigate()
  const [sideTargetAmount, setSideTargetAmount] = useState<number | null>(null)
  const [totalTargetAmount, setTotalTargetAmount] = useState<number | null>(null)
  const targetRepo = useState(() => new IncomeTargetRepository())[0]

  useEffect(() => {
    let active = true
    const month = getCurrentLocalMonth()
    Promise.all([
      targetRepo.getForMonth(month, 'side'),
      targetRepo.getForMonth(month, 'total'),
    ])
      .then(([side, total]) => {
        if (!active) return
        setSideTargetAmount(side?.amount ?? null)
        setTotalTargetAmount(total?.amount ?? null)
      })
      .catch(() => {
        if (!active) return
        setSideTargetAmount(null)
        setTotalTargetAmount(null)
      })
    return () => {
      active = false
    }
  }, [targetRepo])

  return (
    <section aria-labelledby="settings-title">
      <PageHeader
        title="基本设置"
        subtitle="个性偏好与目标管理"
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />

      <section className="card profile-card" aria-labelledby="pref-title">
        <h2 className="card-heading" id="pref-title">
          偏好
        </h2>
        <div className="preference-row">
          <span className="preference-label">
            <Leaf size={18} aria-hidden="true" />
            表情化元素
          </span>
          <button
            aria-checked={showEmoji}
            aria-label="表情化元素"
            className={`toggle${showEmoji ? ' is-on' : ''}`}
            onClick={() => setShowEmoji(!showEmoji)}
            role="switch"
            type="button"
          >
            <span />
          </button>
        </div>
      </section>

      <section className="card profile-card" aria-labelledby="targets-title">
        <h2 className="card-heading" id="targets-title">
          目标
        </h2>
        <button
          className="profile-action profile-action-target"
          onClick={() => navigate('/income-targets')}
          type="button"
        >
          <span className="profile-action-icon">
            <Target aria-hidden="true" />
          </span>
          <span className="profile-action-label">月度副业收入目标</span>
          <span className="profile-action-amount">
            {sideTargetAmount !== null
              ? `¥${formatYuan(sideTargetAmount)}`
              : '未设置'}
          </span>
          <ChevronRight className="chevron-icon" size={18} aria-hidden="true" />
        </button>
        <button
          className="profile-action profile-action-target"
          onClick={() => navigate('/income-targets')}
          type="button"
        >
          <span className="profile-action-icon">
            <WalletCards aria-hidden="true" />
          </span>
          <span className="profile-action-label">月度总收入目标</span>
          <span className="profile-action-amount">
            {totalTargetAmount !== null
              ? `¥${formatYuan(totalTargetAmount)}`
              : '未设置'}
          </span>
          <ChevronRight className="chevron-icon" size={18} aria-hidden="true" />
        </button>
      </section>
    </section>
  )
}

const APP_VERSION = 'v0.0.0'

function AboutPage({ showEmoji }: { showEmoji: boolean }) {
  const navigate = useNavigate()
  const [installState, setInstallState] = useState('浏览器中使用')

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-expect-error - iOS Safari uses navigator.standalone
      window.navigator.standalone === true
    setInstallState(isStandalone ? '已安装（独立窗口）' : '未安装（浏览器中使用）')
  }, [])

  const handleRefresh = () => {
    window.location.reload()
  }

  return (
    <section aria-labelledby="about-title">
      <PageHeader
        title="关于简账"
        subtitle="简单记账，清晰生活"
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />

      <section className="card about-hero">
        <div className="about-hero-icon">
          <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="简账应用图标" />
        </div>
        <h2>简账 Pocket Ledger</h2>
        <p>轻量个人记账 · 数据仅存于本设备</p>
      </section>

      <section className="card about-info-list">
        <div className="about-info-row">
          <span className="about-info-label">安装状态</span>
          <span className="about-info-value">{installState}</span>
        </div>
        <div className="about-info-row">
          <span className="about-info-label">数据占用</span>
          <span className="about-info-value">本地 IndexedDB</span>
        </div>
        <div className="about-info-row">
          <span className="about-info-label">应用版本</span>
          <span className="about-info-value">{APP_VERSION}</span>
        </div>
      </section>

      <section className="card about-actions">
        <button className="primary-button about-action-btn" type="button">
          检测更新
        </button>
        <button
          className="secondary-button about-action-btn"
          onClick={handleRefresh}
          type="button"
        >
          <RefreshCw size={16} aria-hidden="true" />
          刷新应用资源
        </button>
        <p className="about-hint">
          刷新应用资源不会删除账单数据，但需要重新加载应用。
        </p>
      </section>

      <section className="card about-install">
        <h3 className="about-install-title">
          <Smartphone size={18} aria-hidden="true" />
          添加到主屏幕（推荐）
        </h3>
        <ul className="about-install-list">
          <li>
            <strong>iPhone / iPad：</strong>
            Safari 打开本页 → 点「分享」按钮 →「添加到主屏幕」。
          </li>
          <li>
            <strong>电脑：</strong>
            Chrome / Edge 地址栏右侧的安装图标，或在菜单中选择「安装」。
          </li>
        </ul>
        <p className="about-hint">
          安装后像 App 一样全屏使用，浏览器不会清理简账的离线数据。
        </p>
      </section>
    </section>
  )
}

const insightRuleIcons: Record<InsightRuleId, typeof ChartNoAxesCombined> = {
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

function InsightResultPage({ showEmoji }: { showEmoji: boolean }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [analysis, setAnalysis] = useState<Awaited<ReturnType<typeof getConsumptionInsights>>>()
  const [loadError, setLoadError] = useState('')
  const [refresh, setRefresh] = useState(0)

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

  const openTarget = (item: InsightItem) => {
    const params = new URLSearchParams(item.target.query)
    if (item.target.path === '/bills') {
      params.set('from', `${location.pathname}${location.search}`)
    }
    navigate(`${item.target.path}?${params.toString()}`, {
      state: { sourceScrollY: window.scrollY },
    })
  }

  return (
    <section className="insights-page insights-container">
      <PageHeader
        title="消费洞察结果"
        subtitle="本地规则分析"
        showEmoji={showEmoji}
        onBack={() => navigate(-1)}
      />
      <section aria-label="消费洞察结果" className="card consumption-insights-card">
        {loadError ? (
          <div className="consumption-insights-empty">
            <p role="alert">暂无</p>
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
          <p className="consumption-insights-empty" aria-live="polite">正在分析本地账单…</p>
        ) : analysis.insufficientData ? (
          <p className="consumption-insights-empty">
            {showEmoji && <span aria-hidden="true">🔍 </span>}
            数据不足，记满两个月账单后即可查看分析
          </p>
        ) : analysis.items.length === 0 ? (
          <p className="consumption-insights-empty">
            {showEmoji && <span aria-hidden="true">🌱 </span>}
            暂无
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
    </section>
  )
}

function PageLoading() {
  return (
    <div className="card management-empty" aria-live="polite">
      正在加载页面…
    </div>
  )
}

function PageHeader({
  title,
  subtitle,
  showEmoji,
  onBack,
}: {
  title: string
  subtitle: string
  showEmoji: boolean
  onBack?: () => void
}) {
  return (
    <header className="page-header">
      <div className="page-header-title-block">
        {onBack ? (
          <button
            className="header-title-button"
            onClick={onBack}
            type="button"
          >
            <ArrowLeft size={20} aria-hidden="true" />
            <h1 className="page-title">{title}</h1>
          </button>
        ) : (
          <h1 className="page-title">{title}</h1>
        )}
        <p className="page-subtitle">{subtitle}</p>
      </div>
      <div className="avatar" aria-label="简账个人中心">
        {showEmoji ? (
          <span aria-hidden="true">🌿</span>
        ) : (
          <CircleUserRound aria-hidden="true" />
        )}
      </div>
    </header>
  )
}

function ProfileAction({
  icon,
  label,
  onClick,
  isLast = false,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  isLast?: boolean
}) {
  return (
    <button
      className={`profile-action${isLast ? ' is-last' : ''}`}
      onClick={onClick}
      type="button"
    >
      <span className="profile-action-icon">{icon}</span>
      <span className="profile-action-label">{label}</span>
      <ChevronRight className="chevron-icon" size={18} aria-hidden="true" />
    </button>
  )
}

function MobileNavigation({ showEmoji }: { showEmoji: boolean }) {
  return (
    <nav aria-label="主导航" className="mobile-navigation">
      <NavigationLinks showEmoji={showEmoji} />
      <div className="home-indicator" aria-hidden="true" />
    </nav>
  )
}

function DesktopNavigation({ showEmoji }: { showEmoji: boolean }) {
  return (
    <aside className="desktop-navigation" aria-label="主导航">
      <div className="brand-mark" aria-hidden="true">
        <WalletCards size={24} />
      </div>
      <NavigationLinks showEmoji={showEmoji} />
    </aside>
  )
}

function NavigationLinks({ showEmoji }: { showEmoji: boolean }) {
  const location = useLocation()
  const billOrigin = new URLSearchParams(location.search).get('from')
  const isCurrentPage = (to: string) => {
    if (to === '/') {
      return location.pathname === '/' || (location.pathname === '/bills' && billOrigin === '/')
    }

    if (to === '/expenses') {
      return (
        location.pathname === '/expenses' ||
        (location.pathname === '/bills' && billOrigin?.startsWith('/expenses') === true)
      )
    }

    if (to === '/income') {
      return (
        location.pathname === '/income' ||
        location.pathname === '/insights/side-income' ||
        (location.pathname === '/bills' &&
          (billOrigin?.startsWith('/income') === true ||
            billOrigin?.startsWith('/insights/side-income') === true))
      )
    }

    if (to === '/insights') {
      return (
        location.pathname === '/insights' ||
        (location.pathname === '/bills' &&
          billOrigin?.startsWith('/insights') === true &&
          billOrigin?.startsWith('/insights/side-income') !== true)
      )
    }

    return (
      location.pathname.startsWith('/profile') ||
      location.pathname === '/categories' ||
      location.pathname === '/income-sources' ||
      location.pathname === '/backup' ||
      location.pathname === '/trash'
    )
  }
  const links = [
    { to: '/', label: '首页', emoji: '🏠', icon: <House aria-hidden="true" /> },
    {
      to: '/expenses',
      label: '支出',
      emoji: '🧾',
      icon: <ArrowDownRight aria-hidden="true" />,
    },
    {
      to: '/income',
      label: '收入',
      emoji: '💰',
      icon: <ArrowUpRight aria-hidden="true" />,
    },
    {
      to: '/insights',
      label: '洞察',
      emoji: '📊',
      icon: <ChartNoAxesCombined aria-hidden="true" />,
    },
    {
      to: '/profile',
      label: '我的',
      emoji: '👤',
      icon: <CircleUserRound aria-hidden="true" />,
    },
  ]

  return (
    <div className="navigation-links">
      {links.map((link) => {
        const isCurrent = isCurrentPage(link.to)

        return (
          <NavLink
            aria-current={isCurrent ? 'page' : undefined}
            className={`navigation-link${isCurrent ? ' is-active' : ''}`}
            end={link.to === '/'}
            key={link.to}
            to={link.to}
          >
            <span className="navigation-icon" aria-hidden="true">
              {showEmoji ? link.emoji : link.icon}
            </span>
            <span>{link.label}</span>
          </NavLink>
        )
      })}
    </div>
  )
}

export default App
