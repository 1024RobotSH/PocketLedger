import { useEffect, useState } from 'react'
import { ArrowLeft, RotateCcw, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { BillListItem } from '../services/billService'
import { INCOME_GROUP_META } from '../services/statisticsService'
import {
  listDeletedBills,
  permanentlyDeleteBill,
  restoreBill,
} from '../services/billService'
import { categoryIcon } from '../utils/categoryIcon'
import './BillsPage.css'

interface RecycleBinPageProps {
  showEmoji: boolean
  onToast: (message: string) => void
}

interface RecycleBinLoadState {
  version: number
  items?: BillListItem[]
  error?: string
}

function RecycleBinPage({ showEmoji, onToast }: RecycleBinPageProps) {
  const navigate = useNavigate()
  const [version, setVersion] = useState(0)
  const [loadState, setLoadState] = useState<RecycleBinLoadState>()
  const [busyId, setBusyId] = useState<string>()
  const [error, setError] = useState('')
  const currentLoad = loadState?.version === version ? loadState : undefined
  const items = currentLoad?.items
  const loadError = currentLoad?.error
  const isLoading = !items && !loadError

  useEffect(() => {
    let active = true
    listDeletedBills()
      .then((deleted) => {
        if (active) setLoadState({ version, items: deleted })
      })
      .catch((cause: unknown) => {
        if (active) {
          setLoadState({
            version,
            error: cause instanceof Error ? cause.message : '读取回收站失败',
          })
        }
      })
    return () => {
      active = false
    }
  }, [version])

  const handleRestore = async (item: BillListItem) => {
    setBusyId(item.transaction.id)
    setError('')
    try {
      await restoreBill(item.transaction.id)
      setVersion((current) => current + 1)
      onToast('账单已恢复')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '恢复账单失败，请重试')
    } finally {
      setBusyId(undefined)
    }
  }

  const handlePermanentDelete = async (item: BillListItem) => {
    const confirmed = window.confirm(
      `彻底删除「${item.category.name}」账单后将无法恢复，确定继续吗？`,
    )
    if (!confirmed) return

    setBusyId(item.transaction.id)
    setError('')
    try {
      await permanentlyDeleteBill(item.transaction.id)
      setVersion((current) => current + 1)
      onToast('账单已彻底删除')
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : '彻底删除账单失败，请重试',
      )
    } finally {
      setBusyId(undefined)
    }
  }

  return (
    <section aria-labelledby="recycle-bin-title">
      <header className="secondary-page-header">
        <div>
          <button
            aria-label="返回上一页"
            className="back-button back-title-button"
            onClick={() => navigate(-1)}
            type="button"
          >
            <ArrowLeft size={20} aria-hidden="true" />
            <h1 className="page-title" id="recycle-bin-title">回收站</h1>
          </button>
          <p className="page-subtitle">
            {items ? `${items.length} 笔已删除账单` : '管理已删除的账单'}
          </p>
        </div>
      </header>

      {items && items.length >= 100 && (
        <p className="recycle-bin-warning" role="note">
          回收站已有 100 笔或更多账单，建议及时清理。
        </p>
      )}
      {error && <p className="bill-page-error" role="alert">{error}</p>}
      {loadError && (
        <div className="bill-load-error" role="alert">
          <p>回收站加载失败：{loadError}</p>
          <button
            className="secondary-button"
            onClick={() => setVersion((current) => current + 1)}
            type="button"
          >
            重试
          </button>
        </div>
      )}
      {isLoading && (
        <section className="card bill-loading" aria-live="polite">
          正在读取回收站…
        </section>
      )}

      {items && items.length === 0 && (
        <section className="card bills-empty">
          <p>回收站是空的</p>
        </section>
      )}

      {items && items.length > 0 && (
        <div className="bill-groups">
          {items.map((item) => {
            const transaction = item.transaction
            const deletedDate = transaction.deletedAt
              ? new Date(transaction.deletedAt).toLocaleDateString('zh-CN')
              : '—'
            return (
              <article className="card recycle-bin-row" key={transaction.id}>
                <span
                  aria-hidden="true"
                  className={`bill-category-icon ${transaction.type}`}
                >
                  {categoryIcon(item.category.id, item.category.icon, showEmoji, 21)}
                </span>
                <div className="bill-list-description">
                  <div className="bill-list-title">
                    <strong>{item.category.name}</strong>
                    {transaction.type === 'income' &&
                      (item.incomeSource || item.category.incomeGroup) && (
                        <span className="bill-list-source">
                          {item.incomeSource?.name ??
                            INCOME_GROUP_META[item.category.incomeGroup ?? 'other'].name}
                        </span>
                      )}
                  </div>
                  <span className="bill-list-note">
                    {transaction.note || '—'} · {transaction.transactionDate}
                  </span>
                  <span className="bill-list-deleted-date">
                    删除于 {deletedDate}
                  </span>
                </div>
                <strong className={`bill-list-amount ${transaction.type}`}>
                  {transaction.type === 'income' ? '+' : '−'}¥
                  {formatCents(transaction.amount)}
                </strong>
                <div className="recycle-bin-actions">
                  <button
                    aria-label={`恢复${item.category.name}账单`}
                    className="recycle-action restore"
                    disabled={busyId === transaction.id}
                    onClick={() => void handleRestore(item)}
                    type="button"
                  >
                    <RotateCcw size={17} aria-hidden="true" />
                    <span>恢复</span>
                  </button>
                  <button
                    aria-label={`彻底删除${item.category.name}账单`}
                    className="recycle-action permanently-delete"
                    disabled={busyId === transaction.id}
                    onClick={() => void handlePermanentDelete(item)}
                    type="button"
                  >
                    <Trash2 size={17} aria-hidden="true" />
                    <span>彻底删除</span>
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

function formatCents(amount: number): string {
  return `${Math.floor(amount / 100).toLocaleString('zh-CN')}.${String(
    amount % 100,
  ).padStart(2, '0')}`
}

export default RecycleBinPage
