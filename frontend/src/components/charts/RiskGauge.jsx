import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../../lib/motion'
import './gauge.css'

const CX = 100
const CY = 104
const R = 80
const STROKE = 14

// Polar angle in degrees, 180 = left (value 0) through 90 = top (value 0.5)
// to 0 = right (value 1). Converted to SVG coordinates (y grows downward).
function pointAt(angleDeg, radius = R) {
  const rad = (angleDeg * Math.PI) / 180
  return [CX + radius * Math.cos(rad), CY - radius * Math.sin(rad)]
}

function angleForValue(value) {
  return 180 - Math.min(1, Math.max(0, value)) * 180
}

function arcPath(fromValue, toValue, radius = R) {
  const a0 = angleForValue(fromValue)
  const a1 = angleForValue(toValue)
  const [x0, y0] = pointAt(a0, radius)
  const [x1, y1] = pointAt(a1, radius)
  const largeArc = Math.abs(a0 - a1) > 180 ? 1 : 0
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

/**
 * A semicircular risk dial. The three coloured zones are the model's real
 * approve/review/decline thresholds, not decoration — the needle sweeps to
 * whatever probability is passed in.
 */
export function RiskGauge({
  value,
  approveBelow = 0.08,
  rejectAtOrAbove = 0.32,
  label,
  caption,
  size = 220,
}) {
  const needleRef = useRef(null)
  const v = Math.min(1, Math.max(0, value ?? 0))

  useEffect(() => {
    const node = needleRef.current
    if (!node) return undefined
    const angle = angleForValue(v)
    if (prefersReducedMotion()) {
      gsap.set(node, { rotate: 90 - angle, transformOrigin: `${CX}px ${CY}px` })
      return undefined
    }
    const tween = gsap.fromTo(
      node,
      { rotate: 90, transformOrigin: `${CX}px ${CY}px` },
      { rotate: 90 - angle, duration: 1.1, ease: 'elastic.out(1, 0.7)' },
    )
    return () => tween.kill()
  }, [v])

  return (
    <div className="gauge" style={{ maxWidth: size }}>
      <svg className="gauge__svg" viewBox="0 0 200 128" role="img" aria-label={caption || 'Risk gauge'}>
        <path
          d={arcPath(0, 1, R)}
          fill="none"
          stroke="var(--rule-on-ink)"
          strokeWidth={STROKE + 6}
          strokeLinecap="round"
          opacity="0.5"
        />
        <path
          d={arcPath(0, approveBelow)}
          fill="none"
          stroke="var(--moss)"
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
        <path
          d={arcPath(approveBelow, rejectAtOrAbove)}
          fill="none"
          stroke="var(--amber)"
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
        <path
          d={arcPath(rejectAtOrAbove, 1)}
          fill="none"
          stroke="var(--signal)"
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
        <g ref={needleRef}>
          <line x1={CX} y1={CY} x2={CX} y2={CY - R + 18} stroke="var(--text-on-ink)" strokeWidth="3" strokeLinecap="round" />
        </g>
        <circle cx={CX} cy={CY} r="7" fill="var(--text-on-ink)" />
      </svg>
      <div className="gauge__readout">
        <strong className="gauge__value tabular">{(v * 100).toFixed(1)}%</strong>
        {label ? <span className={`gauge__pill gauge__pill--${label.toLowerCase()}`}>{label}</span> : null}
      </div>
      {caption ? <p className="gauge__caption dim">{caption}</p> : null}
    </div>
  )
}
