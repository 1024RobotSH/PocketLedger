import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Category, TransactionType } from '../database/types'
import {
  ManagementService,
  type CategoryDraft,
  type ManagedCategory,
  type ManagedIncomeSource,
} from '../services/managementService'
import { categoryIcon } from '../utils/categoryIcon'
import './ManagementPage.css'

const management = new ManagementService()

interface CategoryManagementPageProps {
  showEmoji: boolean
}

const emptyDraft: CategoryDraft = {
  name: '',
  type: 'expense',
  sourceId: null,
  icon: '🏷️',
  color: '#6B7280',
}

export function CategoryManagementPage({
  showEmoji,
}: CategoryManagementPageProps) {
  const navigate = useNavigate()
  const [categories, setCategories] = useState<ManagedCategory[]>([])
  const [sources, setSources] = useState<ManagedIncomeSource[]>([])
  const [type, setType] = useState<TransactionType>('expense')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [draft, setDraft] = useState<CategoryDraft>(emptyDraft)
  const [editingId, setEditingId] = useState<string>()
  const [formOpen, setFormOpen] = useState(false)
  const [migrationTargets, setMigrationTargets] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = async () => {
    const [nextCategories, nextSources] = await Promise.all([
      management.listCategories(),
      management.listIncomeSources(),
    ])
    setCategories(nextCategories)
    setSources(nextSources)
  }

  useEffect(() => {
    let active = true
    Promise.all([management.listCategories(), management.listIncomeSources()])
      .then(([nextCategories, nextSources]) => {
        if (!active) return
        setCategories(nextCategories)
        setSources(nextSources)
        setError('')
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : '读取分类数据失败')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const visibleCategories = categories
    .filter((category) => {
      if (category.type !== type) return false
      if (type !== 'income' || sourceFilter === 'all') return true
      return (
        (category.sourceId ?? null) ===
        (sourceFilter === 'general' ? null : sourceFilter)
      )
    })
    .sort((left, right) => {
      if (type === 'income' && sourceFilter === 'all') {
        const groupOrder = (category: Category) => {
          if (category.sourceId == null) return -1
          return sources.findIndex((source) => source.id === category.sourceId)
        }
        const orderDifference = groupOrder(left) - groupOrder(right)
        if (orderDifference !== 0) return orderDifference
      }
      return left.sortOrder - right.sortOrder || left.id.localeCompare(right.id)
    })

  const beginCreate = () => {
    setEditingId(undefined)
    setDraft({
      ...emptyDraft,
      type,
      sourceId:
        type === 'income' && sourceFilter !== 'all' && sourceFilter !== 'general'
          ? sourceFilter
          : null,
    })
    setError('')
    setFormOpen(true)
  }

  const beginEdit = (category: Category) => {
    setEditingId(category.id)
    setDraft({
      name: category.name,
      type: category.type,
      sourceId: category.sourceId ?? null,
      icon: category.icon,
      color: category.color,
    })
    setError('')
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(undefined)
    setDraft(emptyDraft)
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await management.saveCategory(draft, editingId)
      await refresh()
      closeForm()
      setNotice(editingId ? '分类已更新' : '分类已添加')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存分类失败')
    } finally {
      setBusy(false)
    }
  }

  const runAction = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      await refresh()
      setNotice(success)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '分类操作失败')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (category: ManagedCategory) => {
    if (
      !window.confirm(`确定删除分类「${category.name}」吗？此操作无法撤销。`)
    ) {
      return
    }
    await runAction(
      () => management.deleteCategory(category.id),
      '分类已删除',
    )
  }

  const handleMigrate = async (category: ManagedCategory) => {
    const targetId = migrationTargets[category.id]
    if (!targetId) {
      setError('请选择迁移目标分类')
      return
    }
    const target = categories.find((item) => item.id === targetId)
    if (
      !target ||
      !window.confirm(
        `将「${category.name}」的 ${category.transactionCount} 笔历史账单迁移到「${target.name}」，然后删除原分类。继续吗？`,
      )
    ) {
      return
    }
    await runAction(async () => {
      const count = await management.migrateCategoryTransactionsAndDelete(
        category.id,
        targetId,
      )
      setNotice(`已迁移 ${count} 笔账单并删除原分类`)
      return count
    }, '分类及关联账单已迁移')
  }

  const handleRestoreDefaults = async () => {
    const confirmed = window.confirm(
      '恢复默认分类与渠道？默认项将恢复初始名称、图标、颜色和启用状态；无账单关联的自定义项将被删除，有账单关联的自定义分类和渠道会保留。不会删除账单。此操作无法撤销。',
    )
    if (!confirmed) return
    await runAction(
      () => management.restoreDefaults(),
      '默认分类与渠道已恢复',
    )
    setSourceFilter('all')
  }

  return (
    <section className="management-page" aria-labelledby="category-management-title">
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
          <h1 className="page-title" id="category-management-title">分类管理</h1>
          <p className="page-subtitle">维护支出和收入分类</p>
        </div>
      </header>

      <div className="management-tabs" role="group" aria-label="分类类型">
        <button
          aria-pressed={type === 'expense'}
          className={type === 'expense' ? 'is-selected' : ''}
          onClick={() => {
            setType('expense')
            setSourceFilter('all')
            closeForm()
          }}
          type="button"
        >
          支出分类
        </button>
        <button
          aria-pressed={type === 'income'}
          className={type === 'income' ? 'is-selected' : ''}
          onClick={() => {
            setType('income')
            setSourceFilter('all')
            closeForm()
          }}
          type="button"
        >
          收入分类
        </button>
      </div>

      {type === 'income' && (
        <label className="management-filter">
          分类范围
          <select
            onChange={(event) => setSourceFilter(event.currentTarget.value)}
            value={sourceFilter}
          >
            <option value="all">全部收入分类</option>
            <option value="general">通用收入分类</option>
            {sources.map((source) => (
              <option key={source.id} value={source.id}>
                {source.name}{source.isActive ? '' : '（已停用）'}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="management-message is-error" role="alert">{error}</p>}
      {notice && <p className="management-message is-success" role="status">{notice}</p>}

      <div className="management-list-heading">
        <h2>{type === 'expense' ? '支出分类' : '收入分类'}</h2>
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
        <form className="card management-form" onSubmit={(event) => void handleSave(event)}>
          <h2>{editingId ? '编辑分类' : '添加分类'}</h2>
          <label>
            分类名称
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
          {draft.type === 'income' && (
            <label>
              收入范围
              <select
                onChange={(event) => {
                  const sourceId = event.currentTarget.value || null
                  setDraft((current) => ({ ...current, sourceId }))
                }}
                value={draft.sourceId ?? ''}
              >
                <option value="">通用收入分类</option>
                {sources.map((source) => (
                  <option key={source.id} value={source.id}>
                    {source.name}{source.isActive ? '' : '（已停用）'}
                  </option>
                ))}
              </select>
            </label>
          )}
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
                aria-label="分类颜色"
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
              {busy ? '保存中…' : '保存分类'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <section className="card management-empty" aria-live="polite">
          正在读取分类…
        </section>
      ) : visibleCategories.length === 0 ? (
        <section className="card management-empty">还没有此范围的分类</section>
      ) : (
        <div className="management-items">
          {visibleCategories.map((category) => {
            const siblings = visibleCategories.filter(
              (item) =>
                item.type === category.type &&
                (item.sourceId ?? null) === (category.sourceId ?? null),
            )
            const siblingIndex = siblings.findIndex(
              (item) => item.id === category.id,
            )
            const migrationOptions = categories.filter(
              (target) =>
                target.id !== category.id &&
                target.type === category.type &&
                target.isActive,
            )
            const categorySource = sources.find(
              (source) => source.id === category.sourceId,
            )
            return (
              <article
                className={`card management-item${category.isActive ? '' : ' is-inactive'}`}
                key={category.id}
              >
                <span
                  className={`management-item-icon ${category.type}`}
                  style={{ color: category.color }}
                >
                  {categoryIcon(category.id, category.icon, showEmoji, 20)}
                </span>
                <div className="management-item-content">
                  <strong>{category.name}</strong>
                  <small>
                    {category.type === 'expense'
                      ? '支出分类'
                      : categorySource?.name ?? '通用收入'}
                    {' · '}{category.transactionCount} 笔关联账单
                    {!category.isActive && ' · 已停用'}
                  </small>
                  {category.transactionCount > 0 && (
                    <small className="management-history-hint">
                      有历史账单，停用不会影响历史记录
                    </small>
                  )}
                </div>
                <div className="management-item-actions">
                  <button
                    aria-label={`上移${category.name}`}
                    className="management-icon-button"
                    disabled={busy || siblingIndex === 0}
                    onClick={() =>
                      void runAction(
                        () => management.moveCategory(category.id, -1),
                        '分类顺序已更新',
                      )
                    }

                    type="button"
                  >
                    <ArrowUp size={17} aria-hidden="true" />
                  </button>
                  <button
                    aria-label={`下移${category.name}`}
                    className="management-icon-button"
                    disabled={busy || siblingIndex === siblings.length - 1}
                    onClick={() =>
                      void runAction(
                        () => management.moveCategory(category.id, 1),
                        '分类顺序已更新',
                      )
                    }

                    type="button"
                  >
                    <ArrowDown size={17} aria-hidden="true" />
                  </button>
                  <button
                    aria-label={`编辑${category.name}`}
                    className="management-icon-button"
                    disabled={busy}
                    onClick={() => beginEdit(category)}
                    type="button"
                  >
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                  <button
                    aria-pressed={!category.isActive}
                    className={`management-status-button${category.isActive ? '' : ' is-active'}`}
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        () => management.setCategoryActive(category.id, !category.isActive),
                        category.isActive ? '分类已停用' : '分类已启用',
                      )
                    }
                    type="button"
                  >
                    {category.isActive ? '停用' : '启用'}
                  </button>
                </div>
                {category.transactionCount === 0 ? (
                  <button
                    aria-label={`删除${category.name}`}
                    className="management-delete-button"
                    disabled={busy}
                    onClick={() => void handleDelete(category)}
                    type="button"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    删除
                  </button>
                ) : (
                  <div className="management-migration">
                    <label>
                      迁移到
                      <select
                        aria-label={`${category.name}历史账单迁移目标`}
                        onChange={(event) => {
                          const targetId = event.currentTarget.value
                          setMigrationTargets((current) => ({
                            ...current,
                            [category.id]: targetId,
                          }))
                        }}
                        value={migrationTargets[category.id] ?? ''}
                      >
                        <option value="">选择同类型分类</option>
                        {migrationOptions.map((target) => (
                          <option key={target.id} value={target.id}>
                            {target.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="management-migrate-button"
                      disabled={busy || migrationOptions.length === 0}
                      onClick={() => void handleMigrate(category)}
                      type="button"
                    >
                      迁移并删除
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      <section className="card management-reset">
        <div>
          <strong>恢复默认分类与渠道</strong>
          <small>不会删除账单；有关联账单的自定义项会保留</small>
        </div>
        <button
          aria-label="恢复默认分类与渠道"
          className="secondary-button"
          disabled={busy}
          onClick={() => void handleRestoreDefaults()}
          type="button"
        >
          <RotateCcw size={17} aria-hidden="true" />
          恢复默认
        </button>
      </section>
    </section>
  )
}

export default CategoryManagementPage
