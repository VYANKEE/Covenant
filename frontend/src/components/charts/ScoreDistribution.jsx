import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../../lib/motion'
import { ChartCard, PAD, VIEW, plotHeight, plotWidth, scaleX } from './Frame'

/** Two overlaid histograms: where the model places defaulters vs non-defaulters. */
export function ScoreDistribution({ distribution, approveThreshold, rejectThreshold }) {
  const groupRef = useRef(null)
  const edges = distribution?.edges || []
  const neg = distribution?.non_default || []
  const pos = distribution?.default || []

  useEffect(() => {
    const node = groupRef.current
    if (!node) return undefined
    const bars = node.querySelectorAll('rect')
    if (!bars.length) return undefined

    if (prefersReducedMotion()) {
      gsap.set(bars, { scaleY: 1, opacity: 1 })
      return undefined
    }

    const tween = gsap.fromTo(
      bars,
      { scaleY: 0, opacity: 0, transformOrigin: 'bottom' },
      {
        scaleY: 1,
        opacity: 1,
        duration: 0.8,
        ease: 'power3.out',
        stagger: 0.008,
        scrollTrigger: { trigger: node, start: 'top 90%', once: true },
      },
    )
    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [edges.length])

  if (!edges.length) return null

  const maxNeg = Math.max(...neg, 1)
  const maxPos = Math.max(...pos, 1)
  const barWidth = plotWidth / (edges.length - 1)

  const bar = (count, max, index, colour, opacity) => {
    const height = (count / max) * (plotHeight / 2 - 8)
    return (
      <rect
        key={`${colour}-${index}`}
        x={PAD.left + index * barWidth + 0.6}
        y={PAD.top + plotHeight / 2 - height}
        width={Math.max(barWidth - 1.2, 0.8)}
        height={Math.max(height, 0.6)}
        fill={colour}
        opacity={opacity}
      />
    )
  }

  return (
    <ChartCard
      title="Where the portfolio lands"
      note="Both classes are scaled to their own peak so the shapes stay comparable — defaulters are 6.7% of the book. The two policy lines are the approve and decline cut-offs."
      aside={
        <span className="chart-legend">
          <span style={{ color: 'var(--moss-soft)' }}><i /> Repaid</span>
          <span style={{ color: 'var(--signal)' }}><i /> Defaulted</span>
        </span>
      }
    >
      <svg className="chart" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" preserveAspectRatio="xMidYMid meet">
        <g ref={groupRef}>
          {neg.map((count, index) => bar(count, maxNeg, index, 'var(--moss-soft)', 0.55))}
          {pos.map((count, index) => bar(count, maxPos, index, 'var(--signal)', 0.75))}
        </g>

        <line
          className="chart__axis"
          x1={PAD.left}
          x2={PAD.left + plotWidth}
          y1={PAD.top + plotHeight / 2}
          y2={PAD.top + plotHeight / 2}
        />

        {[
          { value: approveThreshold, label: 'approve <' },
          { value: rejectThreshold, label: 'decline ≥' },
        ]
          .filter((line) => line.value != null)
          .map((line) => (
            <g key={line.label}>
              <line
                x1={scaleX(line.value)}
                x2={scaleX(line.value)}
                y1={PAD.top}
                y2={PAD.top + plotHeight / 2 + 14}
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="3 4"
                opacity="0.55"
              />
              <text className="chart__tick" x={scaleX(line.value) + 5} y={PAD.top + 12}>
                {line.label} {line.value.toFixed(2)}
              </text>
            </g>
          ))}

        {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
          <text
            key={tick}
            className="chart__tick"
            x={scaleX(tick)}
            y={PAD.top + plotHeight / 2 + 30}
            textAnchor="middle"
          >
            {tick.toFixed(2)}
          </text>
        ))}

        <text
          className="chart__axis-label"
          x={PAD.left + plotWidth / 2}
          y={VIEW.h - 8}
          textAnchor="middle"
        >
          Calibrated default probability
        </text>
      </svg>
    </ChartCard>
  )
}
