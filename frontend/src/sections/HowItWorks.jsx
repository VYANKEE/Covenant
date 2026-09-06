import { Rise, SplitReveal } from '../components/Reveal'

const STEPS = [
  {
    title: 'Borrower information',
    body: 'Ten fields on the application: repayment history, how much of their available credit is in use, income, and a few basic facts about the applicant.',
    tech: 'Validated against the model\'s trained domain before anything else happens.',
  },
  {
    title: 'The model looks for patterns',
    body: 'A gradient-boosted ensemble — hundreds of small decision trees — combines those ten fields into a single risk ranking, the same way it learned from 120,000 past borrowers.',
    tech: 'XGBoost, 300 trees, tuned by randomised search over 3-fold cross-validation.',
  },
  {
    title: 'Risk probability',
    body: 'The raw ranking is calibrated so a score of 0.30 actually corresponds to roughly a 30% observed default rate — not just "riskier than average."',
    tech: 'Isotonic regression, fit on 3 held-out folds.',
  },
  {
    title: 'Decision',
    body: 'The calibrated probability is compared against two thresholds, placed where the cost of each mistake is lowest — not the default 0.5 — to approve, flag for review, or decline.',
    tech: 'Threshold chosen by minimising expected cost, detailed further down.',
  },
]

export function HowItWorks() {
  return (
    <section className="band band--paper-deep" id="how-it-works">
      <div className="atmos atmos--grid" aria-hidden="true" />
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">04 · How it works</span>
          <SplitReveal as="h2" className="display display--lg">
            What does the model do?
          </SplitReveal>
          <Rise>
            <p className="prose">
              You give it information about a borrower. It looks for patterns learned from
              120,000 past borrowers. It returns a probability. That probability becomes a
              decision.
            </p>
          </Rise>
        </header>

        <div className="hiw">
          {STEPS.map((step, index) => (
            <Rise as="article" className="hiw__step" key={step.title} delay={index * 0.07}>
              <div className="hiw__top">
                <span className="mono hiw__index">0{index + 1}</span>
                {index < STEPS.length - 1 ? (
                  <span className="hiw__arrow" aria-hidden="true">
                    →
                  </span>
                ) : null}
              </div>
              <h3 className="display display--sm hiw__title">{step.title}</h3>
              <p className="prose dim hiw__body">{step.body}</p>
              <p className="mono dim hiw__tech">{step.tech}</p>
            </Rise>
          ))}
        </div>
      </div>
    </section>
  )
}
