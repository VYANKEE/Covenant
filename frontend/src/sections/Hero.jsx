import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/motion'
import { num, pct } from '../lib/format'
import { RiskGauge } from '../components/charts/RiskGauge'

const FIELD_ORDER = ['age', 'MonthlyIncome', 'DebtRatio', 'NumberOfOpenCreditLinesAndLoans']

function shortValue(spec) {
  if (spec.kind === 'currency') return `₹${Number(spec.default).toLocaleString('en-US')}`
  if (spec.kind === 'ratio') return Number(spec.default).toFixed(2)
  return String(Math.round(Number(spec.default)))
}

function Mockup({ model, metrics }) {
  const features = model?.features || []
  const byName = Object.fromEntries(features.map((spec) => [spec.name, spec]))
  const rows = FIELD_ORDER.map((name) => byName[name]).filter(Boolean)
  const baseRate = metrics?.dataset?.base_rate ?? 0.067
  const thresholds = model?.thresholds

  return (
    <div className="mock">
      <span className="mock__ghost mock__ghost--a" aria-hidden="true" />
      <span className="mock__ghost mock__ghost--b" aria-hidden="true" />

      <div className="mock__card card">
        <div className="mock__head">
          <span className="mono dim">Example applicant</span>
          <span className="mock__live">
            <i aria-hidden="true" /> illustrative
          </span>
        </div>
        <dl className="mock__rows">
          {rows.length
            ? rows.map((spec) => (
                <div className="mock__row" key={spec.name}>
                  <dt className="dim">{spec.label}</dt>
                  <dd className="tabular">{shortValue(spec)}</dd>
                </div>
              ))
            : ['Age', 'Monthly income', 'Debt ratio', 'Open credit lines'].map((l) => (
                <div className="mock__row" key={l}>
                  <dt className="dim">{l}</dt>
                  <dd className="tabular">—</dd>
                </div>
              ))}
        </dl>
      </div>

      <div className="mock__card mock__card--gauge card">
        <span className="mono dim">Portfolio average risk</span>
        <RiskGauge
          value={baseRate}
          approveBelow={thresholds?.approve_below ?? 0.08}
          rejectAtOrAbove={thresholds?.reject_at_or_above ?? 0.32}
          caption="Real base rate across every held-out borrower — not one prediction."
        />
      </div>
    </div>
  )
}

export function Hero({ model, metrics, onScrollTo }) {
  const rootRef = useRef(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined

    const context = gsap.context(() => {
      if (prefersReducedMotion()) {
        gsap.set('[data-hero]', { opacity: 1, y: 0 })
        return
      }

      const timeline = gsap.timeline({ delay: 0.1 })
      timeline
        .fromTo(
          '[data-hero-line] > span',
          { yPercent: 115 },
          { yPercent: 0, duration: 1, ease: 'power4.out', stagger: 0.08 },
        )
        .fromTo(
          '[data-hero]',
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.75, ease: 'power3.out', stagger: 0.08 },
          '-=0.55',
        )
    }, root)

    return () => context.revert()
  }, [])

  const headline = model?.headline_metrics
  const baseRate = metrics?.dataset?.base_rate

  return (
    <section className="hero band band--ink" ref={rootRef} id="top">
      <div className="hero__glow" aria-hidden="true" />
      <div className="atmos atmos--grid" aria-hidden="true" />

      <div className="hero__inner shell">
        <div className="hero__copy">
          <h1 className="display display--xl hero__headline">
            <span className="reveal-line" data-hero-line>
              <span>Know the risk</span>
            </span>
            <span className="reveal-line" data-hero-line>
              <span>before the decision.</span>
            </span>
          </h1>

          <p className="lede hero__lede dim" data-hero>
            Covenant looks at a borrower's record and estimates the probability of serious
            delinquency — then turns that number into an approve, review or decline decision,
            priced against what it actually costs to be wrong.
          </p>

          <div className="hero__actions" data-hero>
            <button className="btn btn--primary" onClick={() => onScrollTo('try-it')}>
              Try the model
            </button>
            <button className="btn btn--ghost" onClick={() => onScrollTo('how-it-works')}>
              See how it works
            </button>
          </div>

          <div className="hero__stats" data-hero>
            <Stat label="Test AUC" value={headline ? num(headline.auc, 3) : '—'} />
            <Stat
              label="Portfolio default rate"
              value={baseRate ? pct(baseRate, 1) : '6.7%'}
            />
            <Stat
              label="Held-out applications"
              value={
                metrics?.dataset?.rows_test
                  ? metrics.dataset.rows_test.toLocaleString('en-US')
                  : '29,946'
              }
            />
          </div>
        </div>

        <div className="hero__mock" data-hero>
          <Mockup model={model} metrics={metrics} />
        </div>
      </div>
    </section>
  )
}

function Stat({ label, value }) {
  return (
    <div className="hero__stat">
      <strong className="hero__stat-value tabular">{value}</strong>
      <span className="mono hero__stat-label">{label}</span>
    </div>
  )
}
