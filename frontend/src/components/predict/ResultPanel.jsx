import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../../lib/motion'
import { num, pct } from '../../lib/format'
import { ProbabilityDial } from './ProbabilityDial'

const BAND_ACTION = {
  APPROVE: 'Book it. No manual touch required.',
  REVIEW: 'Route to an underwriter with these drivers attached.',
  REJECT: 'Decline, or counter-offer at a lower limit.',
}

export function ResultPanel({ result, onReset, updating = false }) {
  const ref = useRef(null)
  const hasEntered = useRef(false)

  // The first result gets the full entrance. After that — once the "what
  // happens when I change this?" live simulation kicks in — every further
  // update is a quick, subtle flash, not a repeat of the same big
  // animation on every keystroke. Constantly re-running the entrance
  // timeline is exactly the kind of "everything is moving all the time"
  // motion this project is explicitly trying to avoid.
  useEffect(() => {
    const node = ref.current
    if (!node || !result) return undefined

    if (prefersReducedMotion()) {
      gsap.set(node.querySelectorAll('[data-stagger]'), { opacity: 1, y: 0 })
      gsap.set(node, { opacity: 1, y: 0 })
      hasEntered.current = true
      return undefined
    }

    if (!hasEntered.current) {
      // Only the animation actually finishing counts as "entered". If this
      // effect fires twice in a row (React 18 StrictMode intentionally does
      // this once in development) and the first run gets killed before it
      // completes, the flag must stay false — otherwise the surviving run
      // falls through to the "flash" tween below, which never touches
      // [data-stagger] at all, and every bit of result content is left
      // permanently stuck at opacity 0.
      const timeline = gsap.timeline({
        onComplete: () => {
          hasEntered.current = true
        },
      })
      timeline.fromTo(
        node,
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' },
      )
      timeline.fromTo(
        node.querySelectorAll('[data-stagger]'),
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.07 },
        '-=0.35',
      )
      return () => {
        // A kill mid-flight (the StrictMode double-invoke case) can leave
        // [data-stagger] children frozen at opacity 0 — put everything back
        // to a clean, fully-visible resting state so a genuinely interrupted
        // mount never renders blank.
        timeline.kill()
        gsap.set(node, { opacity: 1, y: 0 })
        gsap.set(node.querySelectorAll('[data-stagger]'), { opacity: 1, y: 0 })
      }
    }

    const tween = gsap.fromTo(node, { opacity: 0.55 }, { opacity: 1, duration: 0.35, ease: 'power2.out' })
    return () => tween.kill()
  }, [result])

  if (!result) return null

  const { economics, thresholds } = result
  const net = economics.net_expected_value_per_unit

  return (
    <div className={`result result--${result.band.toLowerCase()}`} ref={ref}>
      {updating ? (
        <div className="result__updating mono" role="status">
          Updating with the changed values…
        </div>
      ) : null}

      <div className="result__top">
        <div data-stagger>
          <span className="mono result__eyebrow">Decision</span>
          <h3 className="display display--md result__headline">{result.headline}</h3>
          <p className="prose result__summary">{result.summary}</p>
          <p className="mono result__action">{BAND_ACTION[result.band]}</p>
        </div>

        <div data-stagger>
          <ProbabilityDial
            probability={result.probability}
            approveThreshold={thresholds.approve_below}
            rejectThreshold={thresholds.reject_at_or_above}
            band={result.band}
          />
        </div>
      </div>

      <div className="result__econ" data-stagger>
        <Metric
          label="Expected loss"
          value={pct(economics.expected_loss_per_unit, 2)}
          hint={`probability × LGD ${economics.lgd}`}
        />
        <Metric
          label="Expected margin"
          value={pct(economics.expected_margin_per_unit, 2)}
          hint={`survival × NIM ${economics.nim}`}
        />
        <Metric
          label="Net expected value"
          value={pct(net, 2)}
          hint={net >= 0 ? 'positive per unit of exposure' : 'negative per unit of exposure'}
          tone={net >= 0 ? 'moss' : 'signal'}
        />
        <Metric label="Scored in" value={`${num(result.latency_ms, 1)} ms`} hint="server-side inference" />
      </div>

      <div className="result__reasons">
        <ReasonColumn
          title="Pushing risk up"
          tone="signal"
          items={result.drivers}
          empty="Nothing in this profile pushes risk above the portfolio baseline."
        />
        <ReasonColumn
          title="Holding risk down"
          tone="moss"
          items={result.mitigants}
          empty="Nothing in this profile offsets the risk drivers."
        />
      </div>

      <div className="result__threshold" data-stagger>
        <span className="mono dim">Model threshold</span>
        <span className="tabular">
          below <b>{num(thresholds.approve_below, 3)}</b> → approve · at or above{' '}
          <b>{num(thresholds.reject_at_or_above, 3)}</b> → decline · between → review
        </span>
      </div>

      <div className="result__foot" data-stagger>
        <p className="dim result__disclaimer">
          Reason codes are exact TreeSHAP contributions from the underlying gradient-boosted
          trees, averaged across the three calibration folds — not a post-hoc narrative.
        </p>
        <button className="result__reset" onClick={onReset}>
          Run another decision
        </button>
      </div>
    </div>
  )
}

function Metric({ label, value, hint, tone }) {
  return (
    <div className="metric">
      <span className="mono metric__label">{label}</span>
      <strong className={`metric__value tabular ${tone ? `metric__value--${tone}` : ''}`}>{value}</strong>
      <span className="metric__hint dim">{hint}</span>
    </div>
  )
}

function ReasonColumn({ title, items, tone, empty }) {
  return (
    <div className="reasons" data-stagger>
      <h4 className={`mono reasons__title reasons__title--${tone}`}>{title}</h4>
      {items?.length ? (
        <ol className="reasons__list">
          {items.map((item) => (
            <li key={item.feature}>
              <div className="reasons__bar">
                <span
                  style={{
                    width: `${Math.min(item.share * 160, 100)}%`,
                    background: tone === 'signal' ? 'var(--signal)' : 'var(--moss-soft)',
                  }}
                />
              </div>
              <p className="reasons__text">{item.reason}</p>
              <p className="reasons__meta mono">
                {item.label} = {Number(item.value).toLocaleString('en-US')} · {pct(item.share, 0)} of
                total attribution
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="dim reasons__empty">{empty}</p>
      )}
    </div>
  )
}
