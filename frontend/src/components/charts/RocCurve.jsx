import { useRef } from 'react'
import { ChartCard, Frame, linePath, useDrawIn } from './Frame'
import { num } from '../../lib/format'

export function RocCurve({ roc, auc }) {
  const pathRef = useRef(null)
  const points = (roc?.fpr || []).map((x, i) => [x, roc.tpr[i]])
  useDrawIn(pathRef, [points.length])

  if (!points.length) return null

  return (
    <ChartCard
      title="ROC — separation across every threshold"
      note="Each point is one possible cut-off. The further the curve bows toward the top-left, the better the model ranks defaulters above non-defaulters, independent of where the policy line is drawn."
      aside={<span className="chart-legend"><span>AUC {num(auc, 4)}</span></span>}
    >
      <Frame
        xLabel="False positive rate"
        yLabel="True positive rate"
        formatX={(v) => v.toFixed(2)}
        formatY={(v) => v.toFixed(2)}
      >
        <path className="chart__line chart__line--reference" d={linePath([[0, 0], [1, 1]])} style={{ opacity: 1 }} />
        <path ref={pathRef} className="chart__line chart__line--primary" d={linePath(points)} />
      </Frame>
    </ChartCard>
  )
}
