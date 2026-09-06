import { useRef } from 'react'
import { ChartCard, Frame, PAD, plotHeight, scaleX, scaleY, useDrawIn } from './Frame'

export function CostCurve({ curve, optimalThreshold, note }) {
  const pathRef = useRef(null)
  const points = curve || []
  const maxCost = points.reduce((acc, p) => Math.max(acc, p.cost), 0) || 1
  const yDomain = [0, maxCost]

  const d = points
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'}${scaleX(p.threshold).toFixed(2)},${scaleY(p.cost, yDomain).toFixed(2)}`,
    )
    .join(' ')

  useDrawIn(pathRef, [points.length, optimalThreshold])

  if (!points.length) return null

  return (
    <ChartCard
      title="Expected cost across every threshold"
      note={note}
      aside={
        <span className="chart-legend">
          <span style={{ color: 'var(--signal)' }}>optimum {optimalThreshold?.toFixed(2)}</span>
        </span>
      }
    >
      <Frame
        xLabel="Decision threshold"
        yLabel="Expected cost (units of exposure)"
        yTicks={[0, 0.25, 0.5, 0.75, 1].map((t) => t * maxCost)}
        yDomain={yDomain}
        formatX={(v) => v.toFixed(2)}
        formatY={(v) => Math.round(v).toLocaleString('en-US')}
      >
        <line
          className="chart__line--reference"
          x1={scaleX(0.5)}
          x2={scaleX(0.5)}
          y1={PAD.top}
          y2={PAD.top + plotHeight}
          stroke="currentColor"
          strokeDasharray="4 6"
          opacity="0.3"
        />
        <text className="chart__tick" x={scaleX(0.5) + 6} y={PAD.top + 12}>
          0.50 default
        </text>

        {optimalThreshold != null ? (
          <>
            <line
              x1={scaleX(optimalThreshold)}
              x2={scaleX(optimalThreshold)}
              y1={PAD.top}
              y2={PAD.top + plotHeight}
              stroke="var(--signal)"
              strokeWidth="1.4"
            />
            <text
              className="chart__tick"
              x={scaleX(optimalThreshold) + 6}
              y={PAD.top + 28}
              fill="var(--signal)"
              opacity="1"
            >
              {optimalThreshold.toFixed(2)} optimal
            </text>
          </>
        ) : null}

        <path ref={pathRef} className="chart__line chart__line--primary" d={d} />
      </Frame>
    </ChartCard>
  )
}
