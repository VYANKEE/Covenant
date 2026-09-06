import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../../lib/motion'
import './chart.css'

export const VIEW = { w: 640, h: 420 }
export const PAD = { top: 26, right: 26, bottom: 46, left: 56 }

export const plotWidth = VIEW.w - PAD.left - PAD.right
export const plotHeight = VIEW.h - PAD.top - PAD.bottom

export const scaleX = (value, [min, max] = [0, 1]) =>
  PAD.left + ((value - min) / (max - min || 1)) * plotWidth

export const scaleY = (value, [min, max] = [0, 1]) =>
  PAD.top + plotHeight - ((value - min) / (max - min || 1)) * plotHeight

export const linePath = (points, xDomain, yDomain) =>
  points
    .map(
      ([x, y], index) =>
        `${index === 0 ? 'M' : 'L'}${scaleX(x, xDomain).toFixed(2)},${scaleY(y, yDomain).toFixed(2)}`,
    )
    .join(' ')

/** Draws a stroked path in as it enters the viewport. */
export function useDrawIn(ref, deps = []) {
  useEffect(() => {
    const node = ref.current
    if (!node) return undefined

    const length = node.getTotalLength?.()
    if (!length) return undefined

    if (prefersReducedMotion()) {
      gsap.set(node, { strokeDasharray: 'none', strokeDashoffset: 0, opacity: 1 })
      return undefined
    }

    gsap.set(node, { strokeDasharray: length, strokeDashoffset: length, opacity: 1 })
    const tween = gsap.to(node, {
      strokeDashoffset: 0,
      duration: 1.6,
      ease: 'power2.inOut',
      scrollTrigger: { trigger: node, start: 'top 92%', once: true },
    })

    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/**
 * Axis + grid scaffolding shared by every chart, so they read as one system.
 */
export function Frame({
  children,
  xTicks = [0, 0.25, 0.5, 0.75, 1],
  yTicks = [0, 0.25, 0.5, 0.75, 1],
  xDomain = [0, 1],
  yDomain = [0, 1],
  xLabel,
  yLabel,
  formatX = (v) => v,
  formatY = (v) => v,
  className = '',
}) {
  const ref = useRef(null)

  return (
    <svg
      ref={ref}
      className={`chart ${className}`}
      viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
      role="img"
      preserveAspectRatio="xMidYMid meet"
    >
      {yTicks.map((tick) => (
        <g key={`y-${tick}`}>
          <line
            className="chart__grid"
            x1={PAD.left}
            x2={PAD.left + plotWidth}
            y1={scaleY(tick, yDomain)}
            y2={scaleY(tick, yDomain)}
          />
          <text
            className="chart__tick"
            x={PAD.left - 10}
            y={scaleY(tick, yDomain)}
            textAnchor="end"
            dominantBaseline="middle"
          >
            {formatY(tick)}
          </text>
        </g>
      ))}

      {xTicks.map((tick) => (
        <text
          key={`x-${tick}`}
          className="chart__tick"
          x={scaleX(tick, xDomain)}
          y={PAD.top + plotHeight + 22}
          textAnchor="middle"
        >
          {formatX(tick)}
        </text>
      ))}

      <line
        className="chart__axis"
        x1={PAD.left}
        x2={PAD.left + plotWidth}
        y1={PAD.top + plotHeight}
        y2={PAD.top + plotHeight}
      />

      {children}

      {xLabel ? (
        <text
          className="chart__axis-label"
          x={PAD.left + plotWidth / 2}
          y={VIEW.h - 6}
          textAnchor="middle"
        >
          {xLabel}
        </text>
      ) : null}

      {yLabel ? (
        <text
          className="chart__axis-label"
          transform={`translate(14, ${PAD.top + plotHeight / 2}) rotate(-90)`}
          textAnchor="middle"
        >
          {yLabel}
        </text>
      ) : null}
    </svg>
  )
}

export function ChartCard({ title, note, children, aside }) {
  return (
    <figure className="chart-card">
      <figcaption className="chart-card__head">
        <h3 className="chart-card__title">{title}</h3>
        {aside}
      </figcaption>
      <div className="chart-card__body">{children}</div>
      {note ? <p className="chart-card__note dim">{note}</p> : null}
    </figure>
  )
}
