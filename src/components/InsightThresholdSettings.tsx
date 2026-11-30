import { useEffect, useState, type FormEvent } from 'react'
import {
  DEFAULT_INSIGHT_THRESHOLDS,
  getInsightThresholds,
  saveInsightThresholds,
  type InsightThresholds,
} from '../services/insightService'
import './InsightThresholdSettings.css'

type ThresholdField = keyof InsightThresholds

const thresholdFields: Array<{
  key: ThresholdField
  label: string
  rule: string
}> = [
  { key: 'expenseChangePercent', label: '支出环比变化', rule: 'R1' },
  { key: 'categorySharePercent', label: '最高分类支出占比', rule: 'R2' },
  { key: 'categoryGrowthPercent', label: '分类支出增长', rule: 'R3' },
]

export function InsightThresholdSettings() {
  const [values, setValues] = useState<InsightThresholds>()
  const [draft, setDraft] = useState<Record<ThresholdField, string>>({
    expenseChangePercent: String(DEFAULT_INSIGHT_THRESHOLDS.expenseChangePercent),
    categorySharePercent: String(DEFAULT_INSIGHT_THRESHOLDS.categorySharePercent),
    categoryGrowthPercent: String(DEFAULT_INSIGHT_THRESHOLDS.categoryGrowthPercent),
  })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    getInsightThresholds()
      .then((result) => {
        if (!active) return
        setValues(result)
        setDraft({
          expenseChangePercent: String(result.expenseChangePercent),
          categorySharePercent: String(result.categorySharePercent),
          categoryGrowthPercent: String(result.categoryGrowthPercent),
        })
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : '消费洞察阈值读取失败')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const load = () => {
    setLoading(true)
    setError('')
    getInsightThresholds()
      .then((result) => {
        setValues(result)
        setDraft({
          expenseChangePercent: String(result.expenseChangePercent),
          categorySharePercent: String(result.categorySharePercent),
          categoryGrowthPercent: String(result.categoryGrowthPercent),
        })
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : '消费洞察阈值读取失败')
      })
      .finally(() => setLoading(false))
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const nextValues: InsightThresholds = {
        expenseChangePercent: Number(draft.expenseChangePercent),
        categorySharePercent: Number(draft.categorySharePercent),
        categoryGrowthPercent: Number(draft.categoryGrowthPercent),
      }
      await saveInsightThresholds(nextValues)
      setValues(nextValues)
      setDraft({
        expenseChangePercent: String(nextValues.expenseChangePercent),
        categorySharePercent: String(nextValues.categorySharePercent),
        categoryGrowthPercent: String(nextValues.categoryGrowthPercent),
      })
      setNotice('阈值已保存')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '消费洞察阈值保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="card profile-card insight-settings-card" aria-labelledby="insight-settings-title">
      <h2 className="card-heading" id="insight-settings-title">
        消费洞察
      </h2>
      <p className="insight-settings-description">
        调整 R1–R3 规则阈值，百分比填写数值（例如 20 表示 20%）。
      </p>
      {loading ? (
        <p className="insight-settings-status" aria-live="polite">
          正在读取设置…
        </p>
      ) : error && !values ? (
        <div className="insight-settings-status">
          <p role="alert">{error}</p>
          <button className="secondary-button" onClick={load} type="button">
            重试
          </button>
        </div>
      ) : (
        <form className="insight-threshold-form" onSubmit={save}>
          {thresholdFields.map(({ key, label, rule }) => (
            <label className="insight-threshold-row" key={key}>
              <span>
                <strong>{label}</strong>
                <small>{rule}</small>
              </span>
              <span className="insight-threshold-input">
                <input
                  aria-label={`${rule} ${label}阈值百分比`}
                  max="1000"
                  min="0"
                  onChange={(event) => {
                    setDraft((current) => ({ ...current, [key]: event.target.value }))
                    setNotice('')
                  }}
                  required
                  step="0.1"
                  type="number"
                  value={draft[key]}
                />
                <span aria-hidden="true">%</span>
              </span>
            </label>
          ))}
          {error && <p className="insight-settings-error" role="alert">{error}</p>}
          {notice && <p className="insight-settings-notice" role="status">{notice}</p>}
          <button className="secondary-button" disabled={saving} type="submit">
            {saving ? '保存中…' : '保存阈值'}
          </button>
        </form>
      )}
    </section>
  )
}
