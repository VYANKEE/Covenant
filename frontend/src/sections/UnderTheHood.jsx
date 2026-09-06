import { Rise, SplitReveal } from '../components/Reveal'
import { int, num } from '../lib/format'

const STACK = ['Python', 'pandas', 'scikit-learn', 'XGBoost', 'FastAPI', 'React', 'GSAP']

const ARCHITECTURE = ['Frontend', 'API', 'Preprocessing', 'Model', 'Calibration', 'Prediction']

export function UnderTheHood({ model, metrics }) {
  return (
    <section className="band band--paper" id="under-the-hood">
      <div className="atmos atmos--dots" aria-hidden="true" />
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">10 · Under the hood</span>
          <SplitReveal as="h2" className="display display--lg">
            The engineering, for anyone who wants to check it.
          </SplitReveal>
          <Rise>
            <p className="prose">
              Every step here is reproducible from the notebook in this repository with a fixed
              seed.
            </p>
          </Rise>
        </header>

        <Rise className="arch">
          {ARCHITECTURE.map((node, index) => (
            <div className="arch__node" key={node}>
              <span className="mono">{node}</span>
              {index < ARCHITECTURE.length - 1 ? (
                <span className="arch__arrow" aria-hidden="true">
                  →
                </span>
              ) : null}
            </div>
          ))}
        </Rise>

        <Rise delay={0.05} className="stack">
          {STACK.map((tool) => (
            <span className="stack__chip" key={tool}>
              {tool}
            </span>
          ))}
        </Rise>

        <Rise delay={0.1} className="method__spec">
          <Spec label="Estimator" value={model?.estimator || '—'} />
          <Spec label="Training rows" value={metrics ? int(metrics.dataset.rows_train) : '119,784'} />
          <Spec label="Hold-out rows" value={metrics ? int(metrics.dataset.rows_test) : '29,946'} />
          <Spec
            label="Approve / decline line"
            value={`${num(model?.thresholds?.approve_below ?? 0, 3)} / ${num(
              model?.thresholds?.reject_at_or_above ?? 0,
              3,
            )}`}
          />
          <Spec
            label="Income imputation"
            value={model ? int(model.imputation.MonthlyIncome) : '—'}
          />
          <Spec label="Random seed" value="42" />
        </Rise>
      </div>
    </section>
  )
}

function Spec({ label, value }) {
  return (
    <div className="spec">
      <span className="mono dim">{label}</span>
      <strong className="tabular">{value}</strong>
    </div>
  )
}
