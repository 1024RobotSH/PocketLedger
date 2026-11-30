import { useMemo, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { Category, IncomeSource } from '../database/types'
import type { BillListItem } from '../services/billService'
import { updateBill } from '../services/billService'
import { parseAmountToCents } from '../services/transactionService'

interface BillEditDialogProps {
  item: BillListItem
  categories: Category[]
  incomeSources: IncomeSource[]
  showEmoji: boolean
  onClose: () => void
  onSaved: () => void
}

function BillEditDialog({
  item,
  categories,
  incomeSources,
  showEmoji,
  onClose,
  onSaved,
}: BillEditDialogProps) {
  const { transaction } = item
  const initialSourceId = transaction.incomeSourceId ?? null
  const [amount, setAmount] = useState(formatCents(transaction.amount))
  const [categoryId, setCategoryId] = useState(transaction.categoryId)
  const [incomeSourceId, setIncomeSourceId] = useState(initialSourceId)
  const [transactionDate, setTransactionDate] = useState(transaction.transactionDate)
  const [transactionTime, setTransactionTime] = useState(
    transaction.transactionTime ?? '',
  )
  const [note, setNote] = useState(transaction.note)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const availableCategories = useMemo(
    () =>
      categories.filter((category) => {
        const compatible =
          transaction.type === 'expense'
            ? category.sourceId == null
            : category.sourceId == null ||
              category.sourceId === incomeSourceId
        const currentInactiveCategory =
          category.id === transaction.categoryId &&
          incomeSourceId === initialSourceId
        return (
          category.type === transaction.type &&
          compatible &&
          (category.isActive || currentInactiveCategory)
        )
      }),
    [
      categories,
      incomeSourceId,
      initialSourceId,
      transaction.categoryId,
      transaction.type,
    ],
  )

  const changeIncomeSource = (value: string) => {
    const nextSourceId = value || null
    setIncomeSourceId(nextSourceId)
    const nextOptions = categories.filter(
      (category) =>
        category.type === 'income' &&
        category.isActive &&
        (category.sourceId == null || category.sourceId === nextSourceId),
    )
    const defaultCategory =
      nextOptions.find((category) => category.sourceId === nextSourceId) ??
      nextOptions.find((category) => category.sourceId == null)
    setCategoryId(defaultCategory?.id ?? '')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return

    const amountCents = parseAmountToCents(amount)
    if (amountCents === undefined) {
      setError('请输入大于 0 的有效金额，最多保留两位小数')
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

    setSaving(true)
    setError('')
    try {
      await updateBill(transaction.id, {
        amount: amountCents,
        categoryId,
        incomeSourceId:
          transaction.type === 'income' ? incomeSourceId : null,
        note: note.trim(),
        transactionDate,
        transactionTime: transactionTime || undefined,
      })
      onSaved()
    } catch (cause) {
      setError(
        cause instanceof Error ? `保存失败：${cause.message}` : '保存失败，请重试',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bill-dialog-backdrop" role="presentation">
      <section
        aria-labelledby="bill-edit-title"
        aria-modal="true"
        className="bill-edit-dialog"
        role="dialog"
      >
        <header className="bill-dialog-header">
          <h2 id="bill-edit-title">编辑账单</h2>
          <button
            aria-label="关闭编辑账单"
            className="bill-dialog-close"
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form className="bill-edit-form" onSubmit={(event) => void handleSubmit(event)}>
          <p className={`bill-type-label ${transaction.type}`}>
            {transaction.type === 'income' ? '收入' : '支出'}
          </p>
          <label className="bill-edit-field">
            <span>金额</span>
            <div className="bill-edit-amount">
              <span>¥</span>
              <input
                autoComplete="off"
                inputMode="decimal"
                onChange={(event) => setAmount(event.currentTarget.value)}
                required
                value={amount}
              />
            </div>
          </label>

          {transaction.type === 'income' && (
            <label className="bill-edit-field">
              <span>收入渠道</span>
              <select
                onChange={(event) => changeIncomeSource(event.currentTarget.value)}
                value={incomeSourceId ?? ''}
              >
                <option value="">未指定渠道</option>
                {incomeSources.map((source) => (
                  <option
                    disabled={!source.isActive && source.id !== initialSourceId}
                    key={source.id}
                    value={source.id}
                  >
                    {source.name}
                    {!source.isActive ? '（已停用）' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="bill-edit-field">
            <span>分类</span>
            <select
              onChange={(event) => setCategoryId(event.currentTarget.value)}
              required
              value={categoryId}
            >
              <option disabled value="">
                请选择分类
              </option>
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {showEmoji ? `${category.icon} ` : ''}
                  {category.name}
                  {!category.isActive ? '（已停用）' : ''}
                </option>
              ))}
            </select>
          </label>

          <div className="bill-edit-date-row">
            <label className="bill-edit-field">
              <span>日期</span>
              <input
                onChange={(event) => setTransactionDate(event.currentTarget.value)}
                required
                type="date"
                value={transactionDate}
              />
            </label>
            <label className="bill-edit-field">
              <span>时间</span>
              <input
                onChange={(event) => setTransactionTime(event.currentTarget.value)}
                type="time"
                value={transactionTime}
              />
            </label>
          </div>

          <label className="bill-edit-field">
            <span>备注</span>
            <input
              autoComplete="off"
              maxLength={200}
              onChange={(event) => setNote(event.currentTarget.value)}
              placeholder="添加备注（可选）"
              value={note}
            />
          </label>

          {error && <p className="bill-form-error" role="alert">{error}</p>}
          <div className="bill-dialog-actions">
            <button
              className="secondary-button"
              disabled={saving}
              onClick={onClose}
              type="button"
            >
              取消
            </button>
            <button className="primary-button" disabled={saving} type="submit">
              {saving ? '正在保存…' : '保存修改'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function formatCents(amount: number): string {
  return `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, '0')}`
}

export default BillEditDialog
