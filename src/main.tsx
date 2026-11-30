import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'
import StartupMessage from './components/StartupMessage'
import { initializeDatabase } from './database/initialize'

if (import.meta.env.PROD) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      if (window.confirm('发现新版本简账，是否立即更新？')) {
        void updateSW(true)
      }
    },
  })
}

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('应用启动失败：找不到根节点')

const root = createRoot(rootElement)

async function startApplication(): Promise<void> {
  root.render(
    <StrictMode>
      <StartupMessage message="正在准备本地账本…" />
    </StrictMode>,
  )

  try {
    await initializeDatabase()
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '本地数据库初始化失败'
    root.render(
      <StrictMode>
        <StartupMessage
          message="简账无法访问本地存储，账本数据尚未加载。"
          error={message}
          onRetry={() => void startApplication()}
        />
      </StrictMode>,
    )
  }
}

void startApplication()
