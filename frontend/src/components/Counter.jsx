import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/motion'

/** Counts up to `value` once the element scrolls into view. */
export function Counter({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 1.6,
  className = '',
  separator = false,
}) {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node || value === null || value === undefined || Number.isNaN(value)) return undefined

    const render = (n) => {
      const fixed = Number(n).toFixed(decimals)
      const formatted = separator
        ? Number(fixed).toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })
        : fixed
      node.textContent = `${prefix}${formatted}${suffix}`
    }

    if (prefersReducedMotion()) {
      render(value)
      return undefined
    }

    const state = { n: 0 }
    render(0)
    const tween = gsap.to(state, {
      n: value,
      duration,
      ease: 'power2.out',
      onUpdate: () => render(state.n),
      scrollTrigger: { trigger: node, start: 'top 90%', once: true },
    })

    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [value, decimals, prefix, suffix, duration, separator])

  return <span ref={ref} className={`tabular ${className}`} />
}
