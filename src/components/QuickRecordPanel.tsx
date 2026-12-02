import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react'
import { X } from 'lucide-react'
import type {
  Category,
  IncomeCategoryGroup,
  IncomeSource,
  TransactionType,
} from '../database/types'
import { CategoryRepository } from '../repositories/categoryRepository'
import { IncomeSourceRepository } from '../repositories/incomeSourceRepository'
import { SettingsRepository } from '../repositories/settingsRepository'
import {
  createTransaction,
  getCurrentLocalDate,
  getCurrentLocalTime,
  parseAmountToCents,
} from '../services/transactionService'
import { categoryIcon } from '../utils/categoryIcon'
import './QuickRecordPanel.css'

interface QuickRecordPanelProps {
  showEmoji: boolean
  onClose: () => void
  onSaved: () => void
  onToast: (message: string) => void
}

const categoryRepository = new CategoryRepository()
const incomeSourceRepository = new IncomeSourceRepository()
const settingsRepository = new SettingsRepository()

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

function QuickRecordPanel({
  showEmoji,
  onClose,
  onSaved,
  onToast,
}: QuickRecordPanelProps) {
  const amountInput = useRef<HTMLInputElement>(null)
  const savingRef = useRef(false)
  const [type, setType] = useState<TransactionType>('expense')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [sources, setSources] = useState<IncomeSource[]>([])
  const [incomeSelection, setIncomeSelection] = useState<string>('basic')
  const [transactionDate, setTransactionDate] = useState(getCurrentLocalDate)
  const [transactionTime, setTransactionTime] = useState(getCurrentLocalTime)
  const [note, setNote] = useState('')
  const [saveAndContinue, setSaveAndContinue] = useState(false)
  const [error, setError] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    settingsRepository
      .get('defaultTransactionType')
      .then((defaultType) => {
        if (!active) return
        if (defaultType === 'income' || defaultType === 'expense') {
          setType(defaultType)
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : '读取记账设置失败',
          )
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    incomeSourceRepository
      .list(true)
      .then((result) => {
        if (active) setSources(result)
      })
      .catch(() => {
        /* 渠道读取失败时仅展示内置分组 */
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    const recentCategoryKey = `recentCategory.${type}.${type === 'income' ? incomeSelection : ''}`
    const categoriesRequest =
      type === 'income'
        ? isIncomeGroupKey(incomeSelection)
          ? categoryRepository.listByIncomeGroup(incomeSelection)
          : categoryRepository
              .listByType('income')
              .then((items) =>
                items.filter((category) => category.sourceId === incomeSelection),
              )
        : categoryRepository.listByType(type)

    Promise.all([
      categoriesRequest,
      settingsRepository.get(recentCategoryKey),
    ])
      .then(([availableCategories, recentCategory]) => {
        if (!active) return
        setCategories(availableCategories)

        const recentId =
          typeof recentCategory === 'string' &&
          availableCategories.some(({ id }) => id === recentCategory)
            ? recentCategory
            : undefined
        setCategoryId(recentId ?? availableCategories[0]?.id ?? '')
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : '读取分类数据失败',
          )
        }
      })

    return () => {
      active = false
    }
  }, [type, incomeSelection])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, saving])

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType)
    setCategoryId('')
    setError('')
    setSaveFailed(false)
  }

  const handleSelectionChange = (nextSelection: string) => {
    setIncomeSelection(nextSelection)
    setCategoryId('')
    setError('')
    setSaveFailed(false)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (savingRef.current) return

    const amountCents = parseAmountToCents(amount)
    if (amountCents === undefined) {
      setError('请输入大于 0 的有效金额，最多保留两位小数')
      amountInput.current?.focus()
      return
    }
    if (!categoryId) {
      setError('请选择账单分类')
      return
    }
    if (!transactionDate) {
      setError('请选择交易日期')
      return
    }

    const selectedCategory = categories.find((cat) => cat.id === categoryId)
    const inferredSourceId =
      type === 'income' ? (selectedCategory?.sourceId ?? null) : null

    savingRef.current = true
    setSaving(true)
    setError('')
    setSaveFailed(false)
    try {
      await createTransaction({
        type,
        amount: amountCents,
        categoryId,
        incomeSourceId: inferredSourceId,
        transactionDate,
        ...(transactionTime ? { transactionTime } : {}),
        note: note.trim(),
      })

      onSaved()
      onToast(
        saveAndContinue
          ? showEmoji
            ? '又记一笔，继续吧 ✍️'
            : '已保存，可继续记账'
          : showEmoji
            ? '记好啦 ✅'
            : '保存成功',
      )

      if (saveAndContinue) {
        setAmount('')
        setNote('')
        window.setTimeout(() => amountInput.current?.focus(), 0)
      } else {
        onClose()
      }
    } catch (cause) {
      const detail =
        cause instanceof Error
          ? cause.message
          : '本地存储不可用，请检查浏览器设置或导出数据'
      setError(`保存失败：${detail}`)
      setSaveFailed(true)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !saving) onClose()
  }

  // 新增的自定义收入渠道也会出现在收入分类选择中
  const customSources = sources.filter(
    (source) => !isIncomeGroupKey(source.id),
  )

  return (
    <div
      className="quick-record-backdrop"
      onMouseDown={handleBackdropClick}
      role="presentation"
    >
      <section
        aria-labelledby="quick-record-title"
        aria-modal="true"
        className="quick-record-panel"
        role="dialog"
      >
        <div className="panel-handle" aria-hidden="true" />
        <header className="panel-header">
          <h2 id="quick-record-title">记一笔</h2>
          <button
            aria-label="关闭记账面板"
            className="panel-close"
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form className="quick-record-form" onSubmit={(event) => void handleSubmit(event)}>
          <div className="record-type-switch" aria-label="收支类型">
            <button
              aria-pressed={type === 'expense'}
              className={type === 'expense' ? 'is-selected expense-selected' : ''}
              onClick={() => handleTypeChange('expense')}
              type="button"
            >
              支出
            </button>
            <button
              aria-pressed={type === 'income'}
              className={type === 'income' ? 'is-selected income-selected' : ''}
              onClick={() => handleTypeChange('income')}
              type="button"
            >
              收入
            </button>
          </div>

          <label className="amount-entry">
            <span className="amount-currency">¥</span>
            <input
              ref={amountInput}
              aria-label="金额"
              autoComplete="off"
              autoFocus
              enterKeyHint="done"
              inputMode="decimal"
              onChange={(event) => {
                setAmount(event.currentTarget.value)
                setError('')
                setSaveFailed(false)
              }}
              placeholder="0.00"
              type="text"
              value={amount}
            />
          </label>

          {type === 'income' && (
            <fieldset className="income-source-section">
              <legend>收入分类</legend>
              <div className="source-chips">
                {incomeGroupMeta.map(({ group, label, emoji }) => (
                  <button
                    aria-pressed={incomeSelection === group}
                    className={`source-chip${incomeSelection === group ? ' is-selected' : ''}`}
                    key={group}
                    onClick={() => handleSelectionChange(group)}
                    type="button"
                  >
                    <span aria-hidden="true">{emoji}</span>
                    <span>{label}</span>
                  </button>
                ))}
                {customSources.map((source) => (
                  <button
                    aria-pressed={incomeSelection === source.id}
                    className={`source-chip${incomeSelection === source.id ? ' is-selected' : ''}`}
                    key={source.id}
                    onClick={() => handleSelectionChange(source.id)}
                    type="button"
                  >
                    <span aria-hidden="true">{source.icon}</span>
                    <span>{source.name}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset className="category-section">
            <legend>{type === 'income' ? '收入类别' : '选择分类'}</legend>
            <div className="category-grid">
              {categories.map((category) => (
                <button
                  aria-pressed={categoryId === category.id}
                  className={`category-choice${categoryId === category.id ? ' is-selected' : ''}`}
                  key={category.id}
                  onClick={() => {
                    setCategoryId(category.id)
                    setError('')
                    setSaveFailed(false)
                  }}
                  type="button"
                >
                  <span className="category-choice-icon">
                    {categoryIcon(
                      category.id,
                      category.icon,
                      showEmoji,
                    )}
                  </span>
                  <span className="category-choice-label">{category.name}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="record-date-row">
            <label>
              <span>日期</span>
              <input
                aria-label="交易日期"
                onChange={(event) => {
                  setTransactionDate(event.currentTarget.value)
                  setError('')
                  setSaveFailed(false)
                }}
                required
                type="date"
                value={transactionDate}
              />
            </label>
            <label>
              <span>时间</span>
              <input
                aria-label="交易时间"
                onChange={(event) => {
                  setTransactionTime(event.currentTarget.value)
                  setError('')
                  setSaveFailed(false)
                }}
                type="time"
                value={transactionTime}
              />
            </label>
          </div>

          <label className="note-entry">
            <span>备注</span>
            <input
              autoComplete="off"
              maxLength={200}
              onChange={(event) => {
                setNote(event.currentTarget.value)
                setError('')
                setSaveFailed(false)
              }}
              placeholder="添加备注（可选）"
              type="text"
              value={note}
            />
          </label>

          {error && (
            <p className="record-error" role="alert">
              {error}
            </p>
          )}

          <label className="continue-option">
            <span>保存后继续记账</span>
            <button
              aria-checked={saveAndContinue}
              aria-label="保存后继续记账"
              className={`toggle${saveAndContinue ? ' is-on' : ''}`}
              onClick={() => setSaveAndContinue(!saveAndContinue)}
              role="switch"
              type="button"
            >
              <span />
            </button>
          </label>

          <button
            className="primary-button save-record-button"
            disabled={saving || categories.length === 0}
            type="submit"
          >
            {saving ? '正在保存…' : saveFailed ? '重试保存' : '保存'}
          </button>
        </form>
      </section>
    </div>
  )
}

export default QuickRecordPanel
