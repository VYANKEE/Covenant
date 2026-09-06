import { Rise, SplitReveal } from '../components/Reveal'
import { RocCurve } from '../components/charts/RocCurve'
import { num } from '../lib/format'

export function RocExplainer({ metrics, model, metricsMessage }) {
  const auc = model?.headline_metrics?.auc

  return (
    <section className="band band--paper" id="understand-auc">
      <div className="atmos" aria-hidden="true">
        <span className="atmos__glow" style={{ inset: '-10% auto auto -10%', width: '46%', aspectRatio: 1, background: 'radial-gradient(circle, rgba(41,70,194,0.22), transparent 65%)' }} />
      </div>
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">07 · Understand the AUC</span>
          <SplitReveal as="h2" className="display display--lg">
            What does the ROC curve actually show?
          </SplitReveal>
          <Rise>
            <p className="prose">
              ROC-AUC measures how well the model tells higher-risk borrowers apart from
              lower-risk ones, across every possible decision threshold at once — not just the
              one Covenant ships with.
            </p>
          </Rise>
        </header>

        <div className="rocx">
          <Rise className="rocx__read">
            <h3 className="display display--sm">How to read it</h3>
            <p className="prose dim">
              The x-axis is the <b>false alarm rate</b> — good borrowers wrongly flagged as
              risky. The y-axis is the <b>share of actual risk correctly identified</b>. Every
              point on the curve is one possible cut-off between them.
            </p>
            <p className="prose dim">
              The dashed diagonal is what a coin flip would produce — no separation at all. The
              closer the model's curve bows toward the top-left corner, the better it separates
              the two groups.
            </p>
            {auc ? (
              <p className="rocx__stat">
                <span className="mono dim">This model scores</span>
                <strong className="tabular">{num(auc, 3)}</strong>
                <span className="mono dim">— random guessing scores 0.500</span>
              </p>
            ) : null}
          </Rise>

          <Rise delay={0.08} className="rocx__chart">
            {metrics?.roc ? (
              <RocCurve roc={metrics.roc} auc={auc} />
            ) : (
              <div className="notice">
                <span className="mono">Curve not exported</span>
                <p className="prose dim">{metricsMessage}</p>
              </div>
            )}
          </Rise>
        </div>
      </div>
    </section>
  )
}
