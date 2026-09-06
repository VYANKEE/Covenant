import { useEffect, useMemo, useState } from 'react'
import { Rise, SplitReveal } from '../components/Reveal'
import { FeatureImportance } from '../components/charts/FeatureImportance'
import { ratio } from '../lib/format'

export function Signals({ model, metrics, metricsMessage }) {
  const features = model?.features || []
  const importance = metrics?.feature_importance || []
  const quantiles = metrics?.feature_quantiles

  const [active, setActive] = useState(null)

  // Model info and metrics arrive asynchronously; adopt the first row once we have one.
  useEffect(() => {
    if (active) return
    const first = importance[0]?.feature || features[0]?.name
    if (first) setActive(first)
  }, [active, importance, features])

  const byName = useMemo(
    () => Object.fromEntries(features.map((spec) => [spec.name, spec])),
    [features],
  )

  const selected = byName[active]
  const selectedImportance = importance.find((item) => item.feature === active)
  const selectedQuantiles = quantiles?.[active]

  return (
    <section className="band band--paper" id="signals">
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">05 · The signals</span>
          <SplitReveal as="h2" className="display display--lg">
            What information does it use?
          </SplitReveal>
          <Rise>
            <p className="prose">
              Ten fields — repayment history, how much available credit is in use, income, and a
              few basic applicant facts. Nothing about postcode, employer, browsing or device. The
              bars below are how much each field actually drove the trained model's decisions —
              select any row to see what it means.
            </p>
          </Rise>
        </header>

        <div className="signals">
          <div className="signals__bars">
            {importance.length ? (
              <FeatureImportance
                items={importance}
                labelFor={(name) => byName[name]?.label || name}
                activeId={active}
                onSelect={setActive}
              />
            ) : (
              <div className="signals__list">
                {features.map((spec) => (
                  <button
                    key={spec.name}
                    className={`signals__row ${active === spec.name ? 'is-active' : ''}`}
                    onClick={() => setActive(spec.name)}
                  >
                    <span>{spec.label}</span>
                    <span className="mono dim">{spec.group}</span>
                  </button>
                ))}
                <p className="mono dim signals__note">{metricsMessage}</p>
              </div>
            )}
          </div>

          <Rise className="signals__detail">
            {selected ? (
              <>
                <span className="mono signals__group">{selected.group}</span>
                <h3 className="display display--md">{selected.label}</h3>
                <p className="prose">{selected.description}</p>

                <dl className="signals__facts">
                  {selectedImportance ? (
                    <Fact
                      term="Share of model gain"
                      value={`${(selectedImportance.share * 100).toFixed(1)}%`}
                    />
                  ) : null}
                  {selectedQuantiles ? (
                    <>
                      <Fact term="Portfolio median" value={ratio(selectedQuantiles.p50)} />
                      <Fact
                        term="Middle 50% range"
                        value={`${ratio(selectedQuantiles.p25)} — ${ratio(selectedQuantiles.p75)}`}
                      />
                      <Fact term="99th percentile" value={ratio(selectedQuantiles.p99)} />
                    </>
                  ) : null}
                  <Fact
                    term="Accepted input range"
                    value={`${selected.minimum} — ${selected.maximum}`}
                  />
                </dl>

                <div className="signals__directions">
                  <p>
                    <span className="mono signals__dir signals__dir--up">Raises risk</span>
                    {selected.reason_up}
                  </p>
                  <p>
                    <span className="mono signals__dir signals__dir--down">Lowers risk</span>
                    {selected.reason_down}
                  </p>
                </div>
              </>
            ) : null}
          </Rise>
        </div>
      </div>
    </section>
  )
}

function Fact({ term, value }) {
  return (
    <div className="fact">
      <dt className="mono dim">{term}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  )
}
