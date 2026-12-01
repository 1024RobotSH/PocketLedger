import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Pencil,
  Plus,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  ManagementService,
  type IncomeSourceDraft,
  type ManagedIncomeSource,
} from '../services/managementService'
import { incomeSourceIcon } from '../utils/categoryIcon'
import './ManagementPage.css'

const management = new ManagementService()
const emptyDraft: IncomeSourceDraft = {
  name: '',
  icon: '💼',
  color: '#6B7280',
}

interface IncomeSourceManagementPageProps {
  showEmoji: boolean
}

export function IncomeSourceManagementPage({
  showEmoji,
}: IncomeSourceManagementPageProps) {
  const navigate = useNavigate()
  const [sources, setSources] = useState<ManagedIncomeSource[]>([])
  const [draft, setDraft] = useState<IncomeSourceDraft>(emptyDraft)
  const [editingId, setEditingId] = useState<string>()
  const [formOpen, setFormOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = async () => setSources(await management.listIncomeSources())

  useEffect(() => {
    let active = true
    management
      .listIncomeSources()
      .then((result) => {
        if (active) setSources(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : '读取收入渠道失败')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const beginCreate = () => {
    setEditingId(undefined)
    setDraft(emptyDraft)
    setFormOpen(true)
    setError('')
  }

  const beginEdit = (source: ManagedIncomeSource) => {
    setEditingId(source.id)
    setDraft({
      name: source.name,
      icon: source.icon,
      color: source.color,
    })
    setFormOpen(true)
    setError('')
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(undefined)
    setDraft(emptyDraft)
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await management.saveIncomeSource(draft, editingId)
      await refresh()
      closeForm()
      setNotice(editingId ? '收入渠道已更新' : '收入渠道已添加')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存收入渠道失败')
    } finally {
      setBusy(false)
    }
  }

  const runAction = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      await refresh()
      setNotice(message)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '收入渠道操作失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="management-page" aria-labelledby="source-management-title">
      <header className="secondary-page-header">
        <button
          aria-label="返回我的"
          className="back-button"
          onClick={() => navigate('/profile')}
          type="button"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div>
          <h1 className="page-title" id="source-management-title">收入渠道管理</h1>
          <p className="page-subtitle">管理副业及其他收入来源</p>
        </div>
      </header>

      {error && <p className="management-message is-error" role="alert">{error}</p>}
      {notice && <p className="management-message is-success" role="status">{notice}</p>}

      <div className="management-list-heading">
        <h2>收入渠道</h2>
        <button
          className="secondary-button management-add-button"
          disabled={busy}
          onClick={beginCreate}
          type="button"
        >
          <Plus size={17} aria-hidden="true" />
          添加
        </button>
      </div>

      {formOpen && (
        <form className="card management-form" onSubmit={(event) => void save(event)}>
          <h2>{editingId ? '编辑收入渠道' : '添加收入渠道'}</h2>
          <label>
            渠道名称
            <input
              autoComplete="off"
              maxLength={24}
              onChange={(event) => {
                const name = event.currentTarget.value
                setDraft((current) => ({ ...current, name }))
              }}
              required
              value={draft.name}
            />
          </label>
          <div className="management-form-grid">
            <label>
              图标（emoji）
              <input
                autoComplete="off"
                maxLength={8}
                onChange={(event) => {
                  const icon = event.currentTarget.value
                  setDraft((current) => ({ ...current, icon }))
                }}
                required
                value={draft.icon}
              />
            </label>
            <label>
              颜色
              <input
                aria-label="收入渠道颜色"
                className="management-color-input"
                onChange={(event) => {
                  const color = event.currentTarget.value
                  setDraft((current) => ({ ...current, color }))
                }}
                type="color"
                value={draft.color}
              />
            </label>
          </div>
          <div className="management-form-actions">
            <button className="secondary-button" onClick={closeForm} type="button">
              取消
            </button>
            <button className="primary-button" disabled={busy} type="submit">
              {busy ? '保存中…' : '保存渠道'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <section className="card management-empty" aria-live="polite">
          正在读取收入渠道…
        </section>
      ) : sources.length === 0 ? (
        <section className="card management-empty">还没有收入渠道</section>
      ) : (
        <div className="management-items">
          {sources.map((source, index) => (
            <article
              className={`card management-item${source.isActive ? '' : ' is-inactive'}`}
              key={source.id}
            >
              <span
                className="management-item-icon income"
                style={{ color: source.color }}
              >
                {incomeSourceIcon(source.id, source.icon, showEmoji, 20)}
              </span>
              <div className="management-item-content">
                <strong>{source.name}</strong>
                <small>
                  {source.transactionCount} 笔关联收入
                  {!source.isActive && ' · 已停用'}
                </small>
                {source.transactionCount > 0 && (
                  <small className="management-history-hint">
                    停用不影响历史账单及统计
                  </small>
                )}
              </div>
              <div className="management-item-actions">
                <button
                  aria-label={`上移${source.name}`}
                  className="management-icon-button"
                  disabled={busy || index === 0}
                  onClick={() =>
                    void runAction(
                      () => management.moveIncomeSource(source.id, -1),
                      '收入渠道顺序已更新',
                    )
                  }
                  type="button"
                >
                  <ArrowUp size={17} aria-hidden="true" />
                </button>
                <button
                  aria-label={`下移${source.name}`}
                  className="management-icon-button"
                  disabled={busy || index === sources.length - 1}
                  onClick={() =>
                    void runAction(
                      () => management.moveIncomeSource(source.id, 1),
                      '收入渠道顺序已更新',
                    )
                  }

                  type="button"
                >
                  <ArrowDown size={17} aria-hidden="true" />
                </button>
                <button
                  aria-label={`编辑${source.name}`}
                  className="management-icon-button"
                  disabled={busy}
                  onClick={() => beginEdit(source)}
                  type="button"
                >
                  <Pencil size={17} aria-hidden="true" />
                </button>
                <button
                  aria-pressed={!source.isActive}
                  className={`management-status-button${source.isActive ? '' : ' is-active'}`}
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => management.setIncomeSourceActive(source.id, !source.isActive),
                      source.isActive ? '收入渠道已停用' : '收入渠道已启用',
                    )
                  }

                  type="button"
                >
                  {source.isActive ? '停用' : '启用'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="management-footnote">
        停用渠道不会删除历史收入。重新启用后，该渠道可再次用于新增账单。
      </p>
    </section>
  )
}

export default IncomeSourceManagementPage
