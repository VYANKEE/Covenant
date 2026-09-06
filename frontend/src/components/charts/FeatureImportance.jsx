import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../../lib/motion'
import { pct } from '../../lib/format'

/** Horizontal gain bars. Selecting a row surfaces that feature's description. */
export function FeatureImportance({ items, labelFor, activeId, onSelect }) {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    const fills = node.querySelectorAll('.bar__fill')
    if (!fills.length) return undefined

    if (prefersReducedMotion()) {
      gsap.set(fills, { scaleX: (i, el) => Number(el.dataset.share) })
      return undefined
    }

    const tween = gsap.fromTo(
      fills,
      { scaleX: 0 },
      {
        scaleX: (i, el) => Number(el.dataset.share),
        duration: 1.1,
        ease: 'power3.out',
        stagger: 0.06,
        scrollTrigger: { trigger: node, start: 'top 88%', once: true },
      },
    )
    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [items])

  if (!items?.length) return null
  const peak = items[0]?.share || 1

  return (
    <div className="bars" ref={ref}>
      {items.map((item) => {
        const relative = item.share / peak
        const dimmed = activeId && activeId !== item.feature
        return (
          <button
            key={item.feature}
            className={`bar ${dimmed ? 'is-dimmed' : ''}`}
            onClick={() => onSelect?.(item.feature)}
            aria-pressed={activeId === item.feature}
          >
            <span className="bar__top">
              <span>{labelFor?.(item.feature) || item.feature}</span>
              <span className="bar__value">{pct(item.share, 1)}</span>
            </span>
            <span className="bar__track">
              <span className="bar__fill" data-share={relative} style={{ transform: `scaleX(${relative})` }} />
            </span>
          </button>
        )
      })}
    </div>
  )
}
