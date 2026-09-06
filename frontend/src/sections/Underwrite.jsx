import { Rise, SplitReveal } from '../components/Reveal'
import { Workspace } from '../components/predict/Workspace'

export function Underwrite({ model, metrics, health, onRetry }) {
  const offline = !model

  return (
    <section className="band band--paper-deep band--roomy" id="try-it">
      <div className="hero__glow" aria-hidden="true" style={{ inset: '-10% -10% auto auto', width: '46%' }} />
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">09 · Try the model</span>
          <SplitReveal as="h2" className="display display--lg">
            Put an application through it.
          </SplitReveal>
          <Rise>
            <p className="prose">
              This runs the real model, live — not a mockup of one. Fill in an applicant, and it's
              scored by the same calibrated model and the same approve/review/decline policy
              described above.
            </p>
          </Rise>
        </header>

        {offline ? (
          <div className="notice notice--error">
            <span className="mono">Scoring service unreachable</span>
            <p className="prose">
              The API is not answering on this host. Start it from the <code>backend</code> folder
              with <code>uvicorn app.main:app --reload</code>, then retry.
            </p>
            <button className="chip" onClick={onRetry}>
              Retry connection
            </button>
          </div>
        ) : (
          <>
            {health && !health.model_loaded ? (
              <div className="notice notice--error">
                <span className="mono">Model not loaded</span>
                <p className="prose">{health.detail}</p>
              </div>
            ) : null}
            <Workspace model={model} quantiles={metrics?.feature_quantiles} />
          </>
        )}
      </div>
    </section>
  )
}
