import { ArrowLeft, Target } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { IncomeTargetPanel } from './InsightsPage'
import './IncomeTargetPage.css'

export default function IncomeTargetPage() {
  const navigate = useNavigate()
  return (
    <div className="page insights-page">
      <header className="page-header">
        <div>
          <button
            className="back-button back-title-button"
            aria-label="返回上一页"
            onClick={() => navigate(-1)}
            type="button"
          >
            <ArrowLeft aria-hidden="true" />
            <h1 className="page-header-title">预期目标</h1>
          </button>
          <section className="page-subtitle">
            <Target size={16} aria-hidden="true" />
            按月设定收入目标，追踪完成进度
          </section>
        </div>
      </header>

      <div className="page-targets">
        <IncomeTargetPanel
          type="total"
          title="月度总收入目标"
          onChanged={() => { /* 目标变更后页面内已自动刷新 */ }}
        />
        <IncomeTargetPanel
          type="side"
          title="月度副业收入目标"
          onChanged={() => { /* 目标变更后页面内已自动刷新 */ }}
        />
      </div>
    </div>
  )
}
