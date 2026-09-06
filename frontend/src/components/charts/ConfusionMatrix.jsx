import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../../lib/motion'
import { int } from '../../lib/format'

const CELLS = [
  { key: 'tn', caption: 'Correctly approved', tone: 'var(--moss-soft)' },
  { key: 'fp', caption: 'Good customer refused', tone: 'var(--amber)' },
  { key: 'fn', caption: 'Default missed', tone: 'var(--signal)' },
  { key: 'tp', caption: 'Default caught', tone: 'var(--moss-soft)' },
]

export function ConfusionMatrix({ confusion }) {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node || !confusion) return undefined
    const fills = node.querySelectorAll('.cmatrix__fill')
    if (prefersReducedMotion()) {
      gsap.set(fills, { scaleY: 1 })
      return undefined
    }
    const tween = gsap.fromTo(
      fills,
      { scaleY: 0 },
      {
        scaleY: 1,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.07,
        scrollTrigger: { trigger: node, start: 'top 90%', once: true },
      },
    )
    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [confusion])

  if (!confusion) return null

  const total = confusion.tn + confusion.fp + confusion.fn + confusion.tp || 1

  return (
    <div className="cmatrix" ref={ref}>
      <span />
      <span className="cmatrix__label">Predicted repay</span>
      <span className="cmatrix__label">Predicted default</span>

      <span className="cmatrix__label">Actually repaid</span>
      {CELLS.slice(0, 2).map((cell) => (
        <Cell key={cell.key} cell={cell} value={confusion[cell.key]} total={total} />
      ))}

      <span className="cmatrix__label">Actually defaulted</span>
      {CELLS.slice(2).map((cell) => (
        <Cell key={cell.key} cell={cell} value={confusion[cell.key]} total={total} />
      ))}
    </div>
  )
}

function Cell({ cell, value, total }) {
  const share = value / total
  return (
    <div className="cmatrix__cell">
      <span
        className="cmatrix__fill"
        style={{
          background: cell.tone,
          opacity: 0.08 + Math.min(share * 1.4, 0.42),
        }}
      />
      <strong className="cmatrix__value">{int(value)}</strong>
      <span className="cmatrix__caption">{cell.caption}</span>
    </div>
  )
}
