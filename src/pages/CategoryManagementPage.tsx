import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type {
  Category,
  IncomeCategoryGroup,
  TransactionType,
} from '../database/types'
import {
  ManagementService,
  type CategoryDraft,
  type ManagedCategory,
  type ManagedIncomeSource,
} from '../services/managementService'
import { compareIncomeCategories } from '../repositories/categoryRepository'
import EmojiPicker from '../components/EmojiPicker'
import { categoryIcon } from '../utils/categoryIcon'
import './ManagementPage.css'

const management = new ManagementService()

type CategoryTileTone = 'one' | 'two' | 'three' | 'four'

const incomeCategoryGroupTones: Record<
  IncomeCategoryGroup,
  CategoryTileTone
> = {
  basic: 'one',
  wechat: 'two',
  zhihu: 'three',
  other: 'four',
}

const categoryTileTones: CategoryTileTone[] = ['one', 'two', 'three']
const incomeGroupOptions: Array<{
  value: IncomeCategoryGroup
  label: string
}> = [
  { value: 'basic', label: '基础收入' },
  { value: 'wechat', label: '公众号' },
  { value: 'zhihu', label: '知乎平台' },
  { value: 'other', label: '其他收入' },
]
const incomeGroupLabels: Record<IncomeCategoryGroup, string> = {
  basic: '基础收入',
  wechat: '公众号',
  zhihu: '知乎平台',
  other: '其他收入',
}

function getCategoryTileTone(category: Category, index: number): CategoryTileTone {
  if (category.type === 'expense') {
    return categoryTileTones[
      Math.floor(index / 3) % categoryTileTones.length
    ]
  }
  return incomeCategoryGroupTones[category.incomeGroup ?? 'other']
}

interface CategoryManagementPageProps {
  showEmoji: boolean
}

const emptyDraft: CategoryDraft = {
  name: '',
  type: 'expense',
  sourceId: null,
  incomeGroup: null,
  icon: '🏷️',
  color: '#6B7280',
}

export function CategoryManagementPage({
  showEmoji,
}: CategoryManagementPageProps) {
  const navigate = useNavigate()
  const categoryFormRef = useRef<HTMLFormElement>(null)
  const categoryDetailsRef = useRef<HTMLElement>(null)
  const [categories, setCategories] = useState<ManagedCategory[]>([])
  const [sources, setSources] = useState<ManagedIncomeSource[]>([])
  const [type, setType] = useState<TransactionType>('expense')
  const [incomeGroupFilter, setIncomeGroupFilter] = useState<
    'all' | IncomeCategoryGroup
  >('all')
  const [draft, setDraft] = useState<CategoryDraft>(emptyDraft)
  const [editingId, setEditingId] = useState<string>()
  const [detailsCategoryId, setDetailsCategoryId] = useState<string>()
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
      if (type !== 'income' || incomeGroupFilter === 'all') return true
      return category.incomeGroup === incomeGroupFilter
    })
    .sort((left, right) => {
      if (type === 'income') {
        return compareIncomeCategories(left, right, sources)
      }
      return left.sortOrder - right.sortOrder || left.id.localeCompare(right.id)
    })

  const selectedCategory = visibleCategories.find(
    (category) => category.id === detailsCategoryId,
  )
  const selectedCategoryId = selectedCategory?.id

  useEffect(() => {
    if (formOpen) {
      categoryFormRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }
  }, [editingId, formOpen])

  useEffect(() => {
    if (selectedCategoryId) {
      categoryDetailsRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }
  }, [selectedCategoryId])

  const selectedSiblings = selectedCategory
    ? visibleCategories.filter(
        (category) =>
          category.type === selectedCategory.type &&
          (category.sourceId ?? null) === (selectedCategory.sourceId ?? null) &&
          (category.type !== 'income' ||
            category.incomeGroup === selectedCategory.incomeGroup),
      )
    : []
  const selectedSiblingIndex = selectedCategory
    ? selectedSiblings.findIndex(
        (category) => category.id === selectedCategory.id,
      )
    : -1
  const migrationOptions = selectedCategory
    ? categories.filter((target) => {
        if (
          target.id === selectedCategory.id ||
          target.type !== selectedCategory.type ||
          !target.isActive
        ) {
          return false
        }
        return (
          selectedCategory.type !== 'income' ||
          target.sourceId == null ||
          target.sourceId === (selectedCategory.sourceId ?? null)
        )
      })
    : []

  const beginCreate = () => {
    setEditingId(undefined)
    setDetailsCategoryId(undefined)
    setDraft({
      ...emptyDraft,
      type,
      incomeGroup:
        type === 'income'
          ? incomeGroupFilter === 'all'
            ? 'other'
            : incomeGroupFilter
          : null,
    })
    setError('')
    setFormOpen(true)
  }

  const beginEdit = (category: Category) => {
    setEditingId(category.id)
    setDetailsCategoryId(undefined)
    setDraft({
      name: category.name,
      type: category.type,
      sourceId: category.sourceId ?? null,
      incomeGroup: category.incomeGroup,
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
    setIncomeGroupFilter('all')
    setDetailsCategoryId(undefined)
  }

  return (
    <section className="management-page" aria-labelledby="category-management-title">
      <header className="secondary-page-header">
        <div>
          <button
            aria-label="返回上一页"
            className="back-button back-title-button"
            onClick={() => navigate(-1)}
            type="button"
          >
            <ArrowLeft size={20} aria-hidden="true" />
            <h1 className="page-title" id="category-management-title">分类管理</h1>
          </button>
          <p className="page-subtitle">维护支出和收入分类</p>
        </div>
      </header>

      <div className="management-tabs" role="group" aria-label="分类类型">
        <button
          aria-pressed={type === 'expense'}
          className={type === 'expense' ? 'is-selected' : ''}
          onClick={() => {
            setType('expense')
            setIncomeGroupFilter('all')
            setDetailsCategoryId(undefined)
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
            setIncomeGroupFilter('all')
            setDetailsCategoryId(undefined)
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
            onChange={(event) => {
              setIncomeGroupFilter(
                event.currentTarget.value as 'all' | IncomeCategoryGroup,
              )
              setDetailsCategoryId(undefined)
            }}
            value={incomeGroupFilter}
          >
            <option value="all">全部收入</option>
            {incomeGroupOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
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
      <p className="management-category-hint">
        点击分类进行编辑，更多操作可在右上角菜单中查看
      </p>

      {formOpen && (
        <form
          className="card management-form"
          onSubmit={(event) => void handleSave(event)}
          ref={categoryFormRef}
        >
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
            <>
              <label>
                分类组
                <select
                  onChange={(event) => {
                    const incomeGroup = event.currentTarget
                      .value as IncomeCategoryGroup
                    setDraft((current) => ({ ...current, incomeGroup }))
                  }}
                  value={draft.incomeGroup ?? 'other'}
                >
                  {incomeGroupOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                适用收入渠道
                <select
                  onChange={(event) => {
                    const sourceId = event.currentTarget.value || null
                    setDraft((current) => ({ ...current, sourceId }))
                  }}
                  value={draft.sourceId ?? ''}
                >
                  <option value="">全部渠道</option>
                  {sources.map((source) => (
                    <option key={source.id} value={source.id}>
                      {source.name}{source.isActive ? '' : '（已停用）'}
                    </option>
                  ))}
                </select>
              </label>
            </>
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
        <div className="management-category-items">
          {visibleCategories.map((category, index) => {
            return (
              <article
                className={`card management-category-tile${category.isActive ? '' : ' is-inactive'}`}
                data-category-type={category.type}
                data-category-tone={getCategoryTileTone(category, index)}
                key={category.id}
              >
                <button
                  aria-label={`编辑分类${category.name}`}
                  className="management-category-open"
                  disabled={busy}
                  onClick={() => beginEdit(category)}
                  type="button"
                >
                  <span
                    className={`management-category-icon ${category.type}`}
                    style={{ color: category.color }}
                  >
                    {categoryIcon(category.id, category.icon, showEmoji, 22)}
                  </span>
                  <strong>{category.name}</strong>
                  <small>
                    {category.type === 'expense'
                      ? `${category.transactionCount} 笔`
                      : incomeGroupLabels[category.incomeGroup ?? 'other']}
                    {!category.isActive && ' · 已停用'}
                  </small>
                  {category.type === 'income' && (
                    <small>{category.transactionCount} 笔</small>
                  )}
                </button>
                <button
                  aria-expanded={detailsCategoryId === category.id}
                  aria-label={`更多操作：${category.name}`}
                  className="management-category-more"
                  disabled={busy}
                  onClick={() =>
                    setDetailsCategoryId((current) =>
                      current === category.id ? undefined : category.id,
                    )
                  }
                  type="button"
                >
                  <MoreHorizontal size={19} aria-hidden="true" />
                </button>
              </article>
            )
          })}
        </div>
      )}

      {selectedCategory && (
        <section
          aria-labelledby="category-details-title"
          className="card management-category-details"
          ref={categoryDetailsRef}
        >
          <div className="management-category-details-heading">
            <div>
              <h3 id="category-details-title">{selectedCategory.name}</h3>
              <small>
                {selectedCategory.transactionCount} 笔关联账单
                {!selectedCategory.isActive && ' · 已停用'}
              </small>
            </div>
            <button
              className="secondary-button"
              onClick={() => setDetailsCategoryId(undefined)}
              type="button"
            >
              收起
            </button>
          </div>
          {selectedCategory.transactionCount > 0 && (
            <p className="management-category-history-hint">
              停用不会影响历史账单；迁移后会删除此分类。
            </p>
          )}
          <div className="management-category-actions">
            <button
              className="secondary-button"
              disabled={busy || selectedSiblingIndex === 0}
              onClick={() =>
                void runAction(
                  () => management.moveCategory(selectedCategory.id, -1),
                  '分类顺序已更新',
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
                busy || selectedSiblingIndex === selectedSiblings.length - 1
              }
              onClick={() =>
                void runAction(
                  () => management.moveCategory(selectedCategory.id, 1),
                  '分类顺序已更新',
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
              onClick={() => beginEdit(selectedCategory)}
              type="button"
            >
              <Pencil size={16} aria-hidden="true" />
              编辑分类
            </button>
            <button
              aria-pressed={!selectedCategory.isActive}
              className="secondary-button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () =>
                    management.setCategoryActive(
                      selectedCategory.id,
                      !selectedCategory.isActive,
                    ),
                  selectedCategory.isActive ? '分类已停用' : '分类已启用',
                )
              }
              type="button"
            >
              {selectedCategory.isActive ? '停用' : '启用'}
            </button>
          </div>
          {selectedCategory.transactionCount === 0 ? (
            <button
              className="management-category-delete"
              disabled={busy}
              onClick={() => void handleDelete(selectedCategory)}
              type="button"
            >
              <Trash2 size={16} aria-hidden="true" />
              删除分类
            </button>
          ) : (
            <div className="management-category-migration">
              <label>
                迁移历史账单到
                <select
                  aria-label={`${selectedCategory.name}历史账单迁移目标`}
                  onChange={(event) => {
                    const targetId = event.currentTarget.value
                    setMigrationTargets((current) => ({
                      ...current,
                      [selectedCategory.id]: targetId,
                    }))
                  }}
                  value={migrationTargets[selectedCategory.id] ?? ''}
                >
                  <option value="">选择兼容分类</option>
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
                onClick={() => void handleMigrate(selectedCategory)}
                type="button"
              >
                迁移并删除
              </button>
            </div>
          )}
        </section>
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
