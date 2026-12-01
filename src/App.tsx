import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  ChevronRight,
  CircleUserRound,
  House,
  Leaf,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  Tags,
  Target,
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
  ExpensePage,
  InsightsPage,
  SideIncomePage,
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
import './App.css'

type ThemeMode = 'system' | 'light' | 'dark'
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
  const [themeMode, setThemeMode] = useState<ThemeMode>('system')
  const [showEmoji, setShowEmoji] = useState(true)
  const [notice, setNotice] = useState('')
  const [anomaly, setAnomaly] = useState<TransactionAnomalyState>()
  const settingsRepository = useState(() => new SettingsRepository())[0]

  useEffect(() => {
    let active = true
    Promise.all([
      settingsRepository.get('themeMode'),
      settingsRepository.get('showEmoji'),
    ])
      .then(([storedTheme, storedEmoji]) => {
        if (!active) return
        if (
          storedTheme === 'system' ||
          storedTheme === 'light' ||
          storedTheme === 'dark'
        ) {
          setThemeMode(storedTheme)
        }
        if (typeof storedEmoji === 'boolean') {
          setShowEmoji(storedEmoji)
        }
      })
      .catch(() => {
        setNotice('外观设置读取失败，已使用默认设置')
      })
    return () => {
      active = false
    }
  }, [settingsRepository])

  const changeThemeMode = (mode: ThemeMode) => {
    setThemeMode(mode)
    void settingsRepository.set('themeMode', mode).catch(() => {
      setNotice('主题设置保存失败')
    })
  }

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
    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      document.documentElement.dataset.theme =
        themeMode === 'system' ? (colorScheme.matches ? 'dark' : 'light') : themeMode
    }

    applyTheme()
    colorScheme.addEventListener('change', applyTheme)
    return () => colorScheme.removeEventListener('change', applyTheme)
  }, [themeMode])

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
            <Route
              path="/profile"
              element={
                <ProfilePage
                  themeMode={themeMode}
                  setThemeMode={changeThemeMode}
                  showEmoji={showEmoji}
                  setShowEmoji={changeShowEmoji}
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
  themeMode,
  setThemeMode,
  showEmoji,
  setShowEmoji,
}: {
  themeMode: ThemeMode
  setThemeMode: (mode: ThemeMode) => void
  showEmoji: boolean
  setShowEmoji: (show: boolean) => void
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
        管理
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
          icon={<Target aria-hidden="true" />}
          label="预期目标"
          onClick={() => navigate('/income-targets')}
        />
        <ProfileAction
          icon={<ShieldCheck aria-hidden="true" />}
          label="数据备份与恢复"
          onClick={() => navigate('/backup')}
        />
        <ProfileAction
          icon={<ChartNoAxesCombined aria-hidden="true" />}
          label="消费洞察规则"
          onClick={() => navigate('/insights-rules')}
          isLast
        />
      </section>

      <section className="card profile-card" aria-labelledby="appearance-title">
        <h2 className="card-heading" id="appearance-title">
          外观
        </h2>
        <div className="preference-row preference-row-column">
          <span className="preference-label">
            <Sun size={18} aria-hidden="true" />
            深色模式
          </span>
          <div className="theme-options" role="group" aria-label="主题模式">
            <ThemeOption
              icon={<Monitor aria-hidden="true" />}
              label="跟随系统"
              mode="system"
              selectedMode={themeMode}
              onSelect={setThemeMode}
            />
            <ThemeOption
              icon={<Sun aria-hidden="true" />}
              label="浅色"
              mode="light"
              selectedMode={themeMode}
              onSelect={setThemeMode}
            />
            <ThemeOption
              icon={<Moon aria-hidden="true" />}
              label="深色"
              mode="dark"
              selectedMode={themeMode}
              onSelect={setThemeMode}
            />
          </div>
        </div>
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

      <InsightThresholdSettings />

      <section className="card about-card">
        <div className="about-mark" aria-hidden="true">
          <WalletCards size={24} />
        </div>
        <div className="about-info">
          <div className="about-title-row">
            <h2>简账 Pocket Ledger</h2>
            <span className="about-version">v0.0.0</span>
          </div>
          <p>简单记账，清晰生活</p>
        </div>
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
}: {
  title: string
  subtitle: string
  showEmoji: boolean
}) {
  return (
    <header className="page-header">
      <div>
        <h1 className="page-title">{title}</h1>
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

function ThemeOption({
  icon,
  label,
  mode,
  selectedMode,
  onSelect,
}: {
  icon: ReactNode
  label: string
  mode: ThemeMode
  selectedMode: ThemeMode
  onSelect: (mode: ThemeMode) => void
}) {
  return (
    <button
      aria-pressed={selectedMode === mode}
      className={`theme-option${selectedMode === mode ? ' is-selected' : ''}`}
      onClick={() => onSelect(mode)}
      type="button"
    >
      {icon}
      {label}
    </button>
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
