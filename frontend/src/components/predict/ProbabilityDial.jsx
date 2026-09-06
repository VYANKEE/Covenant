import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../../lib/motion'

const R = 92
const CIRC = Math.PI * R // semicircle length
const SCALE_MAX = 0.4 // the decision-relevant range; scores above this pin to the end

const toAngle = (p) => Math.min(p / SCALE_MAX, 1) * 180 - 180
const polar = (angleDeg) => {
  const rad = (angleDeg * Math.PI) / 180
  return [120 + R * Math.cos(rad), 120 + R * Math.sin(rad)]
}

/**
 * Semicircular gauge. The arc is banded by the live policy thresholds, so the
 * reader sees *why* a probability maps to a decision rather than just the number.
 */
export function ProbabilityDial({ probability, approveThreshold, rejectThreshold, band }) {
  const needleRef = useRef(null)
  const valueRef = useRef(null)

  const approveShare = Math.min(approveThreshold / SCALE_MAX, 1)
  const reviewShare = Math.min(rejectThreshold / SCALE_MAX, 1)

  useEffect(() => {
    const needle = needleRef.current
    const label = valueRef.current
    if (!needle || !label) return undefined

    const target = toAngle(probability)
    const render = (p) => {
      label.textContent = `${(p * 100).toFixed(1)}%`
    }

    if (prefersReducedMotion()) {
      gsap.set(needle, { rotation: target + 180, transformOrigin: '120px 120px' })
      render(probability)
      return undefined
    }

    const state = { p: 0 }
    gsap.fromTo(
      needle,
      { rotation: 0, transformOrigin: '120px 120px' },
      { rotation: target + 180, duration: 1.5, ease: 'power4.out' },
    )
    const counter = gsap.to(state, {
      p: probability,
      duration: 1.5,
      ease: 'power4.out',
      onUpdate: () => render(state.p),
    })
    return () => counter.kill()
  }, [probability])

  const [nx, ny] = polar(toAngle(probability))

  return (
    <div className="dial">
      <svg viewBox="0 0 240 148" role="img" aria-label={`Modelled default probability ${(probability * 100).toFixed(1)}%`}>
        <path
          d={`M28 120 A ${R} ${R} 0 0 1 212 120`}
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          opacity="0.12"
          strokeLinecap="round"
        />
        <path
          d={`M28 120 A ${R} ${R} 0 0 1 212 120`}
          fill="none"
          stroke="var(--moss-soft)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${CIRC * approveShare} ${CIRC}`}
        />
        <path
          d={`M28 120 A ${R} ${R} 0 0 1 212 120`}
          fill="none"
          stroke="var(--amber)"
          strokeWidth="10"
          strokeDasharray={`${CIRC * (reviewShare - approveShare)} ${CIRC}`}
          strokeDashoffset={-CIRC * approveShare}
        />
        <path
          d={`M28 120 A ${R} ${R} 0 0 1 212 120`}
          fill="none"
          stroke="var(--signal)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${CIRC * (1 - reviewShare)} ${CIRC}`}
          strokeDashoffset={-CIRC * reviewShare}
        />

        <g ref={needleRef}>
          <line x1="120" y1="120" x2={nx} y2={ny} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="120" cy="120" r="6" fill="currentColor" />
        </g>
      </svg>

      <div className="dial__readout">
        <span ref={valueRef} className="dial__value tabular">0.0%</span>
        <span className="dial__caption mono">modelled default probability</span>
        <span className={`dial__band dial__band--${band?.toLowerCase()}`}>{band}</span>
      </div>

      <div className="dial__scale mono">
        <span>0%</span>
        <span>{(SCALE_MAX * 100).toFixed(0)}%+</span>
      </div>
    </div>
  )
}
