import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import EmojiPicker from '../components/EmojiPicker'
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
  const [basic, setBasic] = useState({ categoryCount: 0, transactionCount: 0 })
  const [draft, setDraft] = useState<IncomeSourceDraft>(emptyDraft)
  const [editingId, setEditingId] = useState<string>()
  const [detailsSourceId, setDetailsSourceId] = useState<string>()
  const [formOpen, setFormOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = async () => setSources(await management.listIncomeSources())

  useEffect(() => {
    let active = true
    Promise.all([
      management.listIncomeSources(),
      management.listCategories(),
    ])
      .then(([result, categories]) => {
        if (!active) return
        setSources(result)
        const basicCategories = categories.filter(
          (category) =>
            category.type === 'income' && category.incomeGroup === 'basic',
        )
        setBasic({
          categoryCount: basicCategories.length,
          transactionCount: basicCategories.reduce(
            (total, category) => total + category.transactionCount,
            0,
          ),
        })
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

  const selectedSource = sources.find(
    (source) => source.id === detailsSourceId,
  )
  const selectedSourceIndex = sources.findIndex(
    (source) => source.id === detailsSourceId,
  )

  const handleDelete = async (source: ManagedIncomeSource) => {
    const confirmed = window.confirm(
      `删除「${source.name}」将永久删除该渠道、其专属分类及 ${source.transactionCount} 笔关联收入账单，相关统计与趋势也会一并清除，且无法恢复。确定继续吗？`,
    )
    if (!confirmed) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await management.deleteIncomeSource(source.id)
      setDetailsSourceId(undefined)
      await refresh()
      setNotice('收入渠道及其数据已删除')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '删除收入渠道失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="management-page" aria-labelledby="source-management-title">
      <header className="secondary-page-header">
        <div>
          <button
            aria-label="返回上一页"
            className="back-button back-title-button"
            onClick={() => navigate(-1)}
            type="button"
          >
            <ArrowLeft size={20} aria-hidden="true" />
            <h1 className="page-title" id="source-management-title">收入渠道管理</h1>
          </button>
          <p className="page-subtitle">管理收入渠道；基础收入为内置分组，其余渠道可自定义</p>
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
          <div className="management-emoji-field">
            <span>常用图标</span>
            <EmojiPicker
              value={draft.icon}
              onChange={(icon) => setDraft((current) => ({ ...current, icon }))}
            />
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
      ) : (
        <div className="management-source-items">
          <article
            className="card management-source-tile management-source-builtin"
            data-source-tone="0"
          >
            <button
              aria-label="查看基础收入分类"
              className="management-source-open"
              onClick={() => navigate('/categories')}
              type="button"
            >
              <span
                className="management-category-icon income"
                style={{ color: '#16A34A' }}
              >
                {incomeSourceIcon('basic', '💼', showEmoji, 22)}
              </span>
              <strong>基础收入</strong>
              <small>
                {basic.categoryCount} 个分类 · {basic.transactionCount} 笔关联收入
              </small>
            </button>
          </article>
          {sources.map((source, index) => (
            <article
              className={`card management-source-tile${source.isActive ? '' : ' is-inactive'}`}
              data-source-tone={Math.floor(index / 3) % 3}
              key={source.id}
            >
              <button
                aria-label={`编辑${source.name}`}
                className="management-source-open"
                disabled={busy}
                onClick={() => beginEdit(source)}
                type="button"
              >
                <span
                  className="management-category-icon income"
                  style={{ color: source.color }}
                >
                  {incomeSourceIcon(source.id, source.icon, showEmoji, 22)}
                </span>
                <strong>{source.name}</strong>
                <small>
                  {source.transactionCount} 笔关联收入
                  {!source.isActive && ' · 已停用'}
                </small>
              </button>
              <button
                aria-expanded={detailsSourceId === source.id}
                aria-label={`更多操作：${source.name}`}
                className="management-category-more"
                disabled={busy}
                onClick={() =>
                  setDetailsSourceId((current) =>
                    current === source.id ? undefined : source.id,
                  )
                }
                type="button"
              >
                <MoreHorizontal size={19} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      )}

      {selectedSource && (
        <section
          aria-labelledby="source-details-title"
          className="card management-category-details"
        >
          <div className="management-category-details-heading">
            <div>
              <h3 id="source-details-title">{selectedSource.name}</h3>
              <small>
                {selectedSource.transactionCount} 笔关联收入
                {!selectedSource.isActive && ' · 已停用'}
              </small>
            </div>
            <button
              className="secondary-button"
              onClick={() => setDetailsSourceId(undefined)}
              type="button"
            >
              收起
            </button>
          </div>
          {selectedSource.transactionCount > 0 && (
            <p className="management-category-history-hint">
              停用不会影响历史账单及统计。
            </p>
          )}
          <div className="management-category-actions">
            <button
              className="secondary-button"
              disabled={busy || selectedSourceIndex === 0}
              onClick={() =>
                void runAction(
                  () => management.moveIncomeSource(selectedSource.id, -1),
                  '收入渠道顺序已更新',
                )
              }
              type="button"
            >
              <ArrowUp size={16} aria-hidden="true" />
              上移
            </button>
            <button
              className="secondary-button"
              disabled={
                busy || selectedSourceIndex === sources.length - 1
              }
              onClick={() =>
                void runAction(
                  () => management.moveIncomeSource(selectedSource.id, 1),
                  '收入渠道顺序已更新',
                )
              }
              type="button"
            >
              <ArrowDown size={16} aria-hidden="true" />
              下移
            </button>
            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => beginEdit(selectedSource)}
              type="button"
            >
              <Pencil size={16} aria-hidden="true" />
              编辑渠道
            </button>
            <button
              aria-pressed={!selectedSource.isActive}
              className="secondary-button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () =>
                    management.setIncomeSourceActive(
                      selectedSource.id,
                      !selectedSource.isActive,
                    ),
                  selectedSource.isActive ? '收入渠道已停用' : '收入渠道已启用',
                )
              }
              type="button"
            >
              {selectedSource.isActive ? '停用' : '启用'}
            </button>
          </div>
          <button
            className="management-category-delete"
            disabled={busy}
            onClick={() => void handleDelete(selectedSource)}
            type="button"
          >
            <Trash2 size={16} aria-hidden="true" />
            删除渠道
          </button>
        </section>
      )}

      <p className="management-footnote">
        基础收入为内置分组，其分类在「分类管理」中维护，不可停用或删除。停用其他渠道不会删除历史收入，重新启用后该渠道可再次用于新增账单。
      </p>
    </section>
  )
}

export default IncomeSourceManagementPage
