import { useRef } from 'react'
import { ChartCard, Frame, linePath, useDrawIn } from './Frame'
import { num } from '../../lib/format'

/**
 * Precision–recall curve. More informative than ROC on an imbalanced
 * portfolio like this one: a "no-skill" model scores at the base rate here,
 * not at 0.5, so the reference line is the observed default rate, not a
 * diagonal.
 */
export function PrecisionRecallCurve({ pr, auc, baseRate }) {
  const pathRef = useRef(null)
  const points = (pr?.recall || []).map((x, i) => [x, pr.precision[i]])
  useDrawIn(pathRef, [points.length])

  if (!points.length) return null

  const baseline = baseRate ?? points[points.length - 1]?.[1] ?? 0

  return (
    <ChartCard
      title="Precision–recall — signal against an imbalanced portfolio"
      note="A model with no skill would sit at the observed default rate, not at 0.5 — this is the harder, more honest read when positives are rare."
      aside={<span className="chart-legend"><span>PR-AUC {num(auc, 4)}</span></span>}
    >
      <Frame
        xLabel="Recall (defaults caught)"
        yLabel="Precision (of flagged, % that default)"
        formatX={(v) => v.toFixed(2)}
        formatY={(v) => v.toFixed(2)}
      >
        <path
          className="chart__line chart__line--reference"
          d={linePath([[0, baseline], [1, baseline]])}
          style={{ opacity: 1 }}
        />
        <path ref={pathRef} className="chart__line chart__line--primary" d={linePath(points)} />
      </Frame>
    </ChartCard>
  )
}
