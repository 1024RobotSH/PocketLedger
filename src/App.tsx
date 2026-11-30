import { useEffect, useState, type ReactNode } from 'react'
import {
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
  Trash2,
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
import { InsightsPage, SideIncomePage } from './pages/InsightsPage'
import RecycleBinPage from './pages/RecycleBinPage'
import './App.css'

type ThemeMode = 'system' | 'light' | 'dark'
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

  const announceComingSoon = (feature: string) => {
    setNotice(`${feature}将在后续阶段接入`)
  }

  return (
    <div className="app-shell">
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
              path="/insights/side-income"
              element={<SideIncomePage showEmoji={showEmoji} />}
            />
            <Route path="/insights" element={<InsightsPage showEmoji={showEmoji} />} />
            <Route
              path="/profile"
              element={
                <ProfilePage
                  themeMode={themeMode}
                  setThemeMode={setThemeMode}
                  showEmoji={showEmoji}
                  setShowEmoji={setShowEmoji}
                  announceComingSoon={announceComingSoon}
                />
              }
            />
            <Route path="/backup" element={<BackupPage />} />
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
  announceComingSoon,
}: {
  themeMode: ThemeMode
  setThemeMode: (mode: ThemeMode) => void
  showEmoji: boolean
  setShowEmoji: (show: boolean) => void
  announceComingSoon: (feature: string) => void
}) {
  const navigate = useNavigate()

  return (
    <section aria-labelledby="profile-title">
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
          onClick={() => announceComingSoon('分类管理')}
        />
        <ProfileAction
          icon={<WalletCards aria-hidden="true" />}
          label="收入渠道管理"
          onClick={() => announceComingSoon('收入渠道管理')}
        />
        <ProfileAction
          icon={<ShieldCheck aria-hidden="true" />}
          label="数据备份与恢复"
          onClick={() => navigate('/backup')}
        />
        <ProfileAction
          icon={<Trash2 aria-hidden="true" />}
          label="回收站"
          onClick={() => navigate('/trash')}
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
        <div>
          <h2>简账 Pocket Ledger</h2>
          <p>简单记账，清晰生活</p>
        </div>
      </section>
    </section>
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
  const links = [
    { to: '/', label: '首页', emoji: '🏠', icon: <House aria-hidden="true" /> },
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
        const isCurrent =
          link.to === '/'
            ? location.pathname === '/' ||
              (location.pathname === '/bills' && billOrigin === '/')
            : link.to === '/profile'
              ? location.pathname.startsWith('/profile') ||
                location.pathname === '/backup' ||
                location.pathname === '/trash'
              : location.pathname.startsWith(link.to) ||
                (link.to === '/insights' &&
                  location.pathname === '/bills' &&
                  billOrigin?.startsWith('/insights') === true)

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
