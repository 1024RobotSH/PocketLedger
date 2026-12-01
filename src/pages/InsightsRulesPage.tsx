import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import './InsightsRulesPage.css'

interface RuleMeta {
  id: 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8' | 'R9' | 'R10'
  title: string
  trigger: string
  description: string
  target: string
  configurable?: string
}

const rules: ReadonlyArray<RuleMeta> = [
  {
    id: 'R1',
    title: '支出变化',
    trigger: '本月支出环比上月 ≥ +20% 或 ≤ −20%',
    description:
      '当本月总支出较上月显著增加或减少时触发，帮助用户第一时间察觉整体消费水平的异动。',
    target: '支出统计页',
    configurable: '阈值可在「我的 · 洞察阈值」中调整',
  },
  {
    id: 'R2',
    title: '分类占比',
    trigger: '某分类支出占本月总支出 ≥ 30% 且金额 > 0',
    description:
      '当某个支出分类占据本月总支出的三分之一以上时触发，提醒用户哪个领域在本月账单里占了主导。',
    target: '该分类账单列表',
    configurable: '阈值可在「我的 · 洞察阈值」中调整',
  },
  {
    id: 'R3',
    title: '分类增长',
    trigger: '某分类支出环比上月 ≥ +30%，且上月该分类金额 > 0',
    description:
      '当某个消费分类环比明显上涨时触发，帮助定位日常支出中正在膨胀的"异常增量"。',
    target: '该分类账单列表',
    configurable: '阈值可在「我的 · 洞察阈值」中调整',
  },
  {
    id: 'R4',
    title: '收入变化',
    trigger: '本月总收入环比上月 ≥ +10% 或 ≤ −10%',
    description:
      '当整体收入出现明显波动时触发，帮助用户把握收入趋势的变化。',
    target: '收入统计页',
  },
  {
    id: 'R5',
    title: '收入来源判断',
    trigger: 'R4 触发时，定位增量最大的渠道',
    description:
      '作为 R4 的补充说明：当收入变化时，自动识别哪个渠道贡献了最大的增量。若所有渠道增量为负则不触发。',
    target: '该渠道账单列表',
  },
  {
    id: 'R6',
    title: '副业渠道变化',
    trigger: '某副业渠道本月金额与上月差额 ≠ 0',
    description:
      '分别监控公众号与知乎等副业渠道的月度收支差额，让副业经营做到心中有数。',
    target: '该渠道账单列表',
  },
  {
    id: 'R7',
    title: '渠道贡献',
    trigger: '某副业渠道占副业收入 ≥ 60% 且副业收入 > 0',
    description:
      '当一个渠道贡献了六成以上的副业收入时触发，帮助用户识别当前最依赖的副业收入来源。',
    target: '副业分析页',
  },
  {
    id: 'R8',
    title: '连续增长',
    trigger: '某分类支出连续 3 个月环比增长，且每月增幅 ≥ 5%',
    description:
      '识别连续增长的消费类别，帮助发现长期膨胀的消费习惯，防微杜渐。',
    target: '该分类月度趋势',
  },
  {
    id: 'R9',
    title: '异常大额',
    trigger: '单笔支出 ≥ 本月自然月均支出口径的 5 倍 且 ≥ 500 元',
    description:
      '定位高出日常水平的单笔大额支出，帮助用户追踪"一次性"或"意外性"的开销。',
    target: '该笔账单详情',
  },
  {
    id: 'R10',
    title: '固定支出识别',
    trigger: '同一分类、金额相近（±5%）的支出连续 3 个月各出现一次',
    description:
      '自动识别租金、会员订阅等固定周期性支出，让隐性的"月账单"浮出水面。',
    target: '该分类账单列表',
  },
]

export default function InsightsRulesPage() {
  const navigate = useNavigate()
  return (
    <div className="page insights-rules-page">
      <header className="page-header">
        <div>
          <button
            className="back-button back-title-button"
            aria-label="返回上一页"
            onClick={() => navigate(-1)}
            type="button"
          >
            <ArrowLeft aria-hidden="true" />
            <h1 className="page-header-title">消费洞察规则</h1>
          </button>
        </div>
      </header>

      <section className="rules-intro">
        <p className="rules-intro-lead">
          简账内置 10 条本地消费洞察规则（R1–R10），基于你的账单自动触发。
          所有规则完全离线运行，不会上传任何数据。
        </p>
        <p className="rules-intro-tip">
          规则计算结果可缓存；新增、修改、删除账单后会自动重新计算。
        </p>
      </section>

      <ol className="rules-list">
        {rules.map((rule) => (
          <li className="rule-card" key={rule.id}>
            <div className="rule-card-head">
              <span className={`rule-badge rule-badge-${rule.id}`}>{rule.id}</span>
              <h3 className="rule-card-title">{rule.title}</h3>
            </div>
            <p className="rule-card-trigger">
              <span className="rule-card-label">触发条件</span>
              {rule.trigger}
            </p>
            <p className="rule-card-description">{rule.description}</p>
            <div className="rule-card-meta">
              <span className="rule-card-meta-item">
                <span className="rule-card-label">点击跳转</span>
                {rule.target}
              </span>
              {rule.configurable && (
                <span className="rule-card-meta-item rule-card-meta-config">
                  {rule.configurable}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
