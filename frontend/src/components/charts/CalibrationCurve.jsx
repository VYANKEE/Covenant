import { useRef } from 'react'
import { ChartCard, Frame, linePath, scaleX, scaleY, useDrawIn } from './Frame'

export function CalibrationCurve({ calibration }) {
  const calRef = useRef(null)
  const rawRef = useRef(null)

  const cal = calibration?.calibrated
  const raw = calibration?.raw
  const calPoints = (cal?.predicted || []).map((x, i) => [x, cal.actual[i]])
  const rawPoints = (raw?.predicted || []).map((x, i) => [x, raw.actual[i]])

  useDrawIn(calRef, [calPoints.length])
  useDrawIn(rawRef, [rawPoints.length])

  if (!calPoints.length) return null

  return (
    <ChartCard
      title="Calibration — is a 30% score really 30%?"
      note="Raw gradient boosting is a good ranker but a poor probability estimate. Isotonic calibration pulls the curve onto the diagonal, which is what makes the cost arithmetic downstream valid."
      aside={
        <span className="chart-legend">
          <span style={{ color: 'var(--signal)' }}><i /> Calibrated</span>
          <span style={{ color: 'var(--amber)' }}><i /> Raw</span>
        </span>
      }
    >
      <Frame
        xLabel="Predicted probability"
        yLabel="Observed default rate"
        formatX={(v) => v.toFixed(2)}
        formatY={(v) => v.toFixed(2)}
      >
        <path className="chart__line chart__line--reference" d={linePath([[0, 0], [1, 1]])} style={{ opacity: 1 }} />
        <path ref={rawRef} className="chart__line chart__line--secondary" d={linePath(rawPoints)} />
        <path ref={calRef} className="chart__line chart__line--primary" d={linePath(calPoints)} />
        {calPoints.map(([x, y]) => (
          <circle key={`c-${x}-${y}`} className="chart__dot" cx={scaleX(x)} cy={scaleY(y)} r={3} />
        ))}
        {rawPoints.map(([x, y]) => (
          <circle key={`r-${x}-${y}`} className="chart__dot chart__dot--secondary" cx={scaleX(x)} cy={scaleY(y)} r={2.6} />
        ))}
      </Frame>
    </ChartCard>
  )
}
