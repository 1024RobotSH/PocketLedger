import { useEffect, useState, type ChangeEvent } from 'react'
import { ArrowLeft, Download, FileUp, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { BackupFile, BackupTotals } from '../database/types'
import { BackupRepository } from '../repositories/backupRepository'
import {
  downloadCsvFile,
  downloadBackupFile,
  downloadBackupText,
  parseBackup,
  restoreBackup,
} from '../services/backupService'
import '../pages/BackupPage.css'

const backupRepository = new BackupRepository()

interface BackupInfo {
  transactionCount: number
  sizeBytes: number
}

function BackupPage() {
  const navigate = useNavigate()
  const [backupInfo, setBackupInfo] = useState<BackupInfo>()
  const [pendingRestore, setPendingRestore] = useState<{
    backup: BackupFile
    json: string
  }>()
  const [restoreSummary, setRestoreSummary] = useState<{
    before: BackupTotals
    after: BackupTotals
  }>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    backupRepository
      .getSnapshot()
      .then((snapshot) => {
        if (active) {
          setBackupInfo({
            transactionCount: snapshot.transactions.length,
            sizeBytes: new Blob([JSON.stringify(snapshot)]).size,
          })
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : '读取本地数据失败')
        }
      })

    return () => {
      active = false
    }
  }, [])

  const handleExport = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await downloadBackupFile(backupRepository)
      setNotice('数据备份已导出')
      const snapshot = await backupRepository.getSnapshot()
      setBackupInfo({
        transactionCount: snapshot.transactions.length,
        sizeBytes: new Blob([JSON.stringify(snapshot)]).size,
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '导出备份失败')
    } finally {
      setBusy(false)
    }
  }

  const handleCsvExport = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await downloadCsvFile(backupRepository)
      setNotice('正常账单 CSV 已导出')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '导出 CSV 失败')
    } finally {
      setBusy(false)
    }
  }

  const handleFileSelection = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    setError('')
    setNotice('')
    setRestoreSummary(undefined)
    setPendingRestore(undefined)
    if (!file) return

    try {
      const json = await file.text()
      setPendingRestore({ backup: parseBackup(json), json })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法读取备份文件')
    }
  }

  const handleRestore = async () => {
    if (!pendingRestore) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const currentSnapshot = await backupRepository.getSnapshot()
      const currentCount = currentSnapshot.transactions.length
      const targetCount = pendingRestore.backup.transactions.length
      const confirmed = window.confirm(
        `导入后将覆盖当前全部数据，现有 ${currentCount} 笔账单将被替换。备份包含 ${targetCount} 笔账单。是否继续？`,
      )
      if (!confirmed) return

      const result = await restoreBackup(
        pendingRestore.json,
        downloadBackupText,
        backupRepository,
      )
      setRestoreSummary({ before: result.before, after: result.after })
      setPendingRestore(undefined)
      setBackupInfo({
        transactionCount: result.after.transactionCount,
        sizeBytes: new Blob([JSON.stringify(pendingRestore.backup)]).size,
      })
      setNotice('数据恢复完成')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '恢复数据失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="backup-title">
      <header className="backup-header">
        <div>
          <button
            aria-label="返回上一页"
            className="back-button back-title-button"
            onClick={() => navigate(-1)}
            type="button"
          >
            <ArrowLeft size={20} aria-hidden="true" />
            <h1 className="page-title" id="backup-title">数据备份</h1>
          </button>
          <p className="page-subtitle">保存或迁移你的本地账本</p>
        </div>
      </header>

      <div className="card backup-stats">
        <div>
          <span className="supporting-text">账单数量（含回收站）</span>
          <strong>{backupInfo?.transactionCount ?? '—'} 笔</strong>
        </div>
        <div>
          <span className="supporting-text">账单数据用量（约）</span>
          <strong>{formatBytes(backupInfo?.sizeBytes)}</strong>
        </div>
      </div>

      {backupInfo && backupInfo.transactionCount > 1000 && (
        <div className="backup-warning" role="note">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>账单已超过 1000 笔，建议尽快导出备份并妥善保存。</span>
        </div>
      )}

      <div className="backup-warning" role="note">
        <ShieldCheck size={18} aria-hidden="true" />
        <span>
          备份文件包含敏感财务信息，请妥善保管，不要上传到公共网络。
        </span>
      </div>

      {error && (
        <p className="backup-message is-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="backup-message is-success" role="status">
          {notice}
        </p>
      )}

      {restoreSummary && (
        <section className="card restore-summary" aria-label="恢复校验结果">
          <h2>恢复校验完成</h2>
          <p>
            账单数量：{restoreSummary.before.transactionCount} 笔 →{' '}
            {restoreSummary.after.transactionCount} 笔
          </p>
          <p>
            金额合计：{formatAmount(restoreSummary.before.amountTotal)} →{' '}
            {formatAmount(restoreSummary.after.amountTotal)}
          </p>
        </section>
      )}

      <section className="card backup-actions">
        <button
          className="backup-action"
          disabled={busy}
          onClick={() => void handleExport()}
          type="button"
        >
          <span className="backup-action-icon">
            <Download size={20} aria-hidden="true" />
          </span>
          <span>
            <strong>导出 JSON 备份</strong>
            <small>包含账单、分类、渠道、目标和设置</small>
          </span>
        </button>
        <button
          className="backup-action"
          disabled={busy}
          onClick={() => void handleCsvExport()}
          type="button"
        >
          <span className="backup-action-icon">
            <Download size={20} aria-hidden="true" />
          </span>
          <span>
            <strong>导出 CSV 账单</strong>
            <small>UTF-8 with BOM，仅包含正常账单</small>
          </span>
        </button>
        <label className={`backup-action${busy ? ' is-disabled' : ''}`}>
          <span className="backup-action-icon">
            <FileUp size={20} aria-hidden="true" />
          </span>
          <span>
            <strong>从 JSON 恢复</strong>
            <small>
              {pendingRestore
                ? `已读取 ${pendingRestore.backup.transactions.length} 笔账单`
                : '选择备份文件，确认后整体覆盖'}
            </small>
          </span>
          <input
            accept="application/json,.json"
            disabled={busy}
            onChange={(event) => void handleFileSelection(event)}
            type="file"
          />
        </label>
      </section>

      {pendingRestore && (
        <button
          className="primary-button restore-button"
          disabled={busy}
          onClick={() => void handleRestore()}
          type="button"
        >
          {busy ? '正在创建前置备份并恢复…' : '确认整体覆盖并恢复'}
        </button>
      )}

      <p className="backup-footnote">
        恢复前会先自动导出当前数据；若前置备份失败，恢复将中止。
      </p>
    </section>
  )
}

function formatBytes(bytes?: number): string {
  if (bytes === undefined) return '计算中'
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

function formatAmount(amount: number): string {
  const yuan = Math.floor(amount / 100).toLocaleString('zh-CN')
  const cents = String(amount % 100).padStart(2, '0')
  return `¥${yuan}.${cents}`
}

export default BackupPage
