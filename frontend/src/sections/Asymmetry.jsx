import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { int, num, pct } from '../lib/format'
import { Rise, SplitReveal } from '../components/Reveal'
import { CostCurve } from '../components/charts/CostCurve'
import { ConfusionMatrix } from '../components/charts/ConfusionMatrix'

const DEBOUNCE_MS = 220

/**
 * The heart of the product. LGD and NIM are assumptions; everything downstream of
 * them is recomputed server-side against the real held-out predictions.
 */
export function Asymmetry({ model, metricsAvailable, metricsMessage }) {
  const defaults = model?.cost_assumptions || { lgd: 0.6, nim: 0.05 }
  const [lgd, setLgd] = useState(defaults.lgd)
  const [nim, setNim] = useState(defaults.nim)
  const [sim, setSim] = useState(null)
  const [state, setState] = useState('idle')
  const [error, setError] = useState(null)
  const timer = useRef(null)

  useEffect(() => {
    setLgd(defaults.lgd)
    setNim(defaults.nim)
  }, [defaults.lgd, defaults.nim])

  const run = useCallback(async (nextLgd, nextNim) => {
    setState('loading')
    try {
      const payload = await api.simulatePolicy(nextLgd, nextNim)
      setSim(payload)
      setState('ready')
      setError(null)
    } catch (err) {
      setError(err)
      setState('error')
    }
  }, [])

  useEffect(() => {
    if (!metricsAvailable) return undefined
    clearTimeout(timer.current)
    timer.current = setTimeout(() => run(lgd, nim), DEBOUNCE_MS)
    return () => clearTimeout(timer.current)
  }, [lgd, nim, metricsAvailable, run])

  const ratio = nim > 0 ? lgd / nim : null

  return (
    <section className="band band--ink-soft" id="decision">
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">08 · From probability to decision</span>
          <SplitReveal as="h2" className="display display--lg">
            One mistake costs twelve of the other.
          </SplitReveal>
          <Rise>
            <p className="prose dim">
              Two numbers set how strict the model should be. <b>Loss given default</b> — roughly
              60% of exposure, what a lender typically loses when a borrower defaults — and{' '}
              <b>net interest margin</b>, around 5%, the profit earned on a loan that's repaid. Only
              their ratio matters: it's what actually moves the decision line.
            </p>
          </Rise>
        </header>

        <div className="asym">
          <div className="asym__controls">
            <Rise>
              <Dial
                label="Loss given default"
                sub="Share of exposure lost when a borrower defaults"
                value={lgd}
                min={0.2}
                max={0.95}
                step={0.01}
                onChange={setLgd}
                format={(v) => pct(v, 0)}
              />
            </Rise>
            <Rise delay={0.06}>
              <Dial
                label="Net interest margin"
                sub="Profit earned on a loan that performs"
                value={nim}
                min={0.01}
                max={0.25}
                step={0.005}
                onChange={setNim}
                format={(v) => pct(v, 1)}
              />
            </Rise>

            <Rise delay={0.12} className="asym__ratio">
              <span className="mono dim">Cost ratio</span>
              <strong className="display display--md">
                {ratio ? `${num(ratio, 1)} : 1` : '—'}
              </strong>
              <p className="dim asym__ratio-note">
                A missed default is {ratio ? num(ratio, 1) : '—'}× more expensive than a wrongly
                refused customer. That single number is what pulls the threshold down from 0.50 to{' '}
                {sim ? num(sim.optimal_threshold, 2) : num(model?.thresholds?.reject_at_or_above ?? 0.07, 2)}.
              </p>
            </Rise>
          </div>

          <div className="asym__output">
            {!metricsAvailable ? (
              <div className="asym__fallback">
                <div className="notice">
                  <span className="mono">Live re-simulation unavailable</span>
                  <p className="prose dim">{metricsMessage}</p>
                </div>

                {model?.thresholds ? (
                  <div className="asym__shipped">
                    <span className="mono dim asym__shipped-label">
                      What is actually running right now
                    </span>
                    <div className="asym__shipped-bar">
                      <span
                        className="asym__shipped-fill"
                        style={{
                          width: `${Math.min(100, (model.thresholds.reject_at_or_above / 0.25) * 100)}%`,
                        }}
                      />
                      <span
                        className="asym__shipped-mark"
                        style={{
                          left: `${Math.min(100, (model.thresholds.approve_below / 0.25) * 100)}%`,
                        }}
                      />
                    </div>
                    <p className="prose dim asym__shipped-copy">
                      Approve below <b className="tabular">{num(model.thresholds.approve_below, 3)}</b>,
                      decline at or above <b className="tabular">{num(model.thresholds.reject_at_or_above, 3)}</b> —
                      both derived from the {ratio ? `${num(ratio, 1)} : 1` : '12 : 1'} cost ratio above,
                      against the model's own held-out predictions. Dragging the sliders re-runs that sweep
                      once <code>model_metrics.json</code> is exported (see the README).
                    </p>
                  </div>
                ) : (
                  <p className="mono dim asym__shipped-label">Waiting for the scoring service…</p>
                )}
              </div>
            ) : null}

            {state === 'error' && error ? (
              <div className="notice notice--error">
                <span className="mono">{error.code?.replace(/_/g, ' ')}</span>
                <p className="prose">{error.message}</p>
              </div>
            ) : null}

            {sim ? (
              <>
                <div className={`asym__headline ${state === 'loading' ? 'is-busy' : ''}`}>
                  <div>
                    <span className="mono dim">Cost-optimal threshold</span>
                    <strong className="display display--lg">{num(sim.optimal_threshold, 2)}</strong>
                  </div>
                  <div className="asym__delta">
                    <span className="mono dim">Versus the naive 0.50 cut-off</span>
                    <strong className="tabular">
                      {sim.cost_saved_vs_half > 0 ? '−' : '+'}
                      {int(Math.abs(sim.cost_saved_vs_half))} cost units
                    </strong>
                    <span className="dim">
                      {pct(
                        sim.cost_at_half ? sim.cost_saved_vs_half / sim.cost_at_half : 0,
                        1,
                      )}{' '}
                      of expected loss removed by moving the line alone — no retraining.
                    </span>
                  </div>
                </div>

                <CostCurve
                  curve={sim.curve}
                  optimalThreshold={sim.optimal_threshold}
                  note={`Swept across ${int(sim.population)} held-out applications at the assumptions above. The curve is steep on the left because missing a default is expensive, and shallow on the right because refusing good customers is not.`}
                />

                <div className="asym__matrix">
                  <div>
                    <h4 className="mono asym__sub">Outcome at the optimum</h4>
                    <ConfusionMatrix confusion={sim.confusion} />
                  </div>
                  <ul className="asym__stats">
                    <li>
                      <span className="mono dim">Defaults caught</span>
                      <strong className="tabular">{pct(sim.confusion.recall, 1)}</strong>
                    </li>
                    <li>
                      <span className="mono dim">Good customers refused</span>
                      <strong className="tabular">{pct(sim.confusion.false_positive_rate, 1)}</strong>
                    </li>
                    <li>
                      <span className="mono dim">Straight-through approvals</span>
                      <strong className="tabular">{pct(sim.confusion.approval_rate, 1)}</strong>
                    </li>
                    <li>
                      <span className="mono dim">Precision on declines</span>
                      <strong className="tabular">{pct(sim.confusion.precision, 1)}</strong>
                    </li>
                  </ul>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

function Dial({ label, sub, value, min, max, step, onChange, format }) {
  return (
    <div className="dialer">
      <div className="dialer__head">
        <span className="dialer__label">{label}</span>
        <strong className="dialer__value tabular">{format(value)}</strong>
      </div>
      <input
        type="range"
        className="dialer__range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
      />
      <p className="dialer__sub dim">{sub}</p>
    </div>
  )
}
