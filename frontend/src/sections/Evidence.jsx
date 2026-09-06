import { useState } from 'react'
import { Counter } from '../components/Counter'
import { Rise, SplitReveal } from '../components/Reveal'
import { RocCurve } from '../components/charts/RocCurve'
import { PrecisionRecallCurve } from '../components/charts/PrecisionRecallCurve'
import { CalibrationCurve } from '../components/charts/CalibrationCurve'
import { ScoreDistribution } from '../components/charts/ScoreDistribution'
import { ComparisonTable } from '../components/charts/ComparisonTable'
import { int, num, pct } from '../lib/format'

const HEADLINES = [
  {
    key: 'auc',
    label: 'ROC-AUC',
    decimals: 4,
    note: 'Probability the model ranks a random defaulter above a random non-defaulter.',
  },
  {
    key: 'pr_auc',
    label: 'PR-AUC',
    decimals: 4,
    note: 'Precision–recall area. Against a 6.7% base rate, a random model scores 0.067.',
  },
  {
    key: 'ks',
    label: 'KS statistic',
    decimals: 4,
    note: 'Maximum separation between the two score distributions. The industry standard in credit.',
  },
]

export function Evidence({ model, metrics, metricsMessage }) {
  const headline = model?.headline_metrics
  const bands = metrics?.bands
  const auc = headline?.auc
  const baseRate = metrics?.dataset?.base_rate
  const [expanded, setExpanded] = useState(false)

  return (
    <section className="band band--ink" id="performance">
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">06 · Performance</span>
          <SplitReveal as="h2" className="display display--lg">
            How good is it, actually?
          </SplitReveal>
          <Rise>
            <p className="prose dim">
              Every figure on this page comes from a stratified 20% hold-out: applications scored
              once, after training was finished, that the model never learned from.
            </p>
          </Rise>
        </header>

        <div className="evidence__hero">
          <Rise className="evidence__hero-metric">
            <span className="mono evidence__metric-label">ROC-AUC</span>
            <strong className="display display--xl tabular">
              <Counter value={auc ?? 0} decimals={4} />
            </strong>
            <span className="mono dim evidence__hero-scale">0.50 = a coin flip · 1.00 = perfect ranking</span>
          </Rise>

          <Rise delay={0.08} className="evidence__hero-copy">
            <p className="prose">
              Take one borrower who actually went on to default and one who didn't, picked at
              random. This is how often the model's score ranks the defaulter as the riskier of
              the two — <b>{auc ? pct(auc, 1) : '—'}</b> of the time, on applications it never
              trained on.
            </p>
            <p className="prose dim">
              This is the number that decided which of four candidate models shipped —{' '}
              not accuracy, which a model that quietly approved everyone would still pass at{' '}
              {baseRate ? pct(1 - baseRate, 1) : '93.3%'}, while catching zero of the borrowers
              who actually default.
            </p>
          </Rise>
        </div>

        <Rise className="evidence__toggle-row">
          <button
            type="button"
            className="chip"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? 'Hide the technical detail' : 'See how we tested it'}
          </button>
          <span className="mono dim evidence__toggle-note">
            ROC curve · calibration · score distribution · candidate comparison
          </span>
        </Rise>

        {expanded ? (
          <div className="evidence__detail">
            <div className="evidence__headline">
              {HEADLINES.map((item) => (
                <div className="evidence__metric" key={item.key}>
                  <span className="mono evidence__metric-label">{item.label}</span>
                  <strong className="display display--lg">
                    <Counter value={headline?.[item.key] ?? 0} decimals={item.decimals} />
                  </strong>
                  <p className="dim evidence__metric-note">{item.note}</p>
                </div>
              ))}
            </div>

            {!metrics ? (
              <Rise>
                <div className="notice">
                  <span className="mono">Curves not exported</span>
                  <p className="prose dim">{metricsMessage}</p>
                </div>
              </Rise>
            ) : (
              <>
                <div className="evidence__charts">
                  <Rise>
                    <RocCurve roc={metrics.roc} auc={headline?.auc} />
                  </Rise>
                  <Rise delay={0.06}>
                    <CalibrationCurve calibration={metrics.calibration} />
                  </Rise>
                  {metrics.pr ? (
                    <Rise delay={0.12}>
                      <PrecisionRecallCurve pr={metrics.pr} auc={headline?.pr_auc} baseRate={baseRate} />
                    </Rise>
                  ) : null}
                </div>

                <Rise className="evidence__wide">
                  <ScoreDistribution
                    distribution={metrics.score_distribution}
                    approveThreshold={model?.thresholds?.approve_below}
                    rejectThreshold={model?.thresholds?.reject_at_or_above}
                  />
                </Rise>

                {bands?.length ? (
                  <Rise className="evidence__bands">
                    <h3 className="mono evidence__sub">What each band actually contains</h3>
                    <div className="bandsplit">
                      {bands.map((band) => (
                        <div
                          className={`bandsplit__item bandsplit__item--${band.band.toLowerCase()}`}
                          key={band.band}
                        >
                          <span className="mono bandsplit__name">{band.band}</span>
                          <strong className="display display--sm">{pct(band.share, 1)}</strong>
                          <span className="dim bandsplit__meta">
                            {int(band.count)} applications · {pct(band.realised_default_rate, 2)}{' '}
                            actually defaulted
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="dim evidence__band-note">
                      The realised default rates are the proof the bands mean something: they rise
                      monotonically across the three policy zones on data the model never trained on.
                    </p>
                  </Rise>
                ) : null}

                <Rise className="evidence__table">
                  <h3 className="mono evidence__sub">Candidates considered</h3>
                  {(() => {
                    const rows = metrics.comparison
                    if (!rows?.length) return null
                    const baseline = rows[0]
                    const champion = [...rows].sort((a, b) => b.auc - a.auc)[0]
                    if (baseline.model === champion.model) return null
                    return (
                      <p className="evidence__journey">
                        <span className="mono evidence__journey-tag">The journey</span>
                        <span>
                          {rows.length} candidates tested. AUC moved from{' '}
                          <b>{num(baseline.auc, 3)}</b> ({baseline.model.toLowerCase()}) to{' '}
                          <b>{num(champion.auc, 3)}</b> ({champion.model}) — the model that shipped.
                        </span>
                      </p>
                    )
                  })()}
                  <ComparisonTable rows={metrics.comparison} />
                  <p className="dim evidence__band-note">
                    Selection was made on AUC, not accuracy. Calibration barely moves ranking
                    quality — that is the point: it changes what the numbers <em>mean</em>, not
                    their order. Precision and recall are quoted at 0.50 purely so the candidates
                    are comparable; the production line sits at{' '}
                    {num(model?.thresholds?.reject_at_or_above ?? 0, 2)}.
                  </p>
                </Rise>

                <Rise>
                  <p className="prose dim evidence__limits-pointer">
                    None of this makes the model infallible — the <a href="#limits">Limits</a>{' '}
                    section further down states plainly where it can be wrong and why.
                  </p>
                </Rise>
              </>
            )}
          </div>
        ) : null}
      </div>
    </section>
  )
}
