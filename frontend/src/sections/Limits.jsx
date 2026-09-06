import { useState } from 'react'
import { Rise, SplitReveal } from '../components/Reveal'

const LIMITS = [
  {
    title: 'It is a research dataset, not a live book',
    plain: 'The market this was trained on can shift, and nothing here notices when it does.',
    body:
      'The training data is a public consumer-credit sample from a single market and period. Default behaviour shifts with the economy; a model fitted to one regime will drift in another and needs monitoring and periodic refitting before it could be trusted operationally.',
  },
  {
    title: 'The cost assumptions are assumptions',
    plain: 'LGD and NIM are published benchmarks, not one lender’s real numbers.',
    body:
      'Loss given default and net interest margin are published industry benchmarks, not figures from any real lender. They are exposed as inputs precisely so they can be replaced with a specific institution’s numbers — the threshold moves when they do, and the interface shows it moving.',
  },
  {
    title: 'No protected attributes, no fairness guarantee',
    plain: 'Absent ≠ fair. Proxies can still exist, and age is used directly.',
    body:
      'No race, gender, religion or postcode is present, so the model cannot use them directly. That is not the same as being fair: proxies exist, and age is used explicitly. A production deployment would require disparate-impact testing across protected groups, which this dataset cannot support.',
  },
  {
    title: 'A probability is not a verdict',
    plain: 'The middle band exists because some cases genuinely need a human.',
    body:
      'The middle band exists because there is a range where the model genuinely does not know enough to be worth acting on automatically. Those applications are for humans, and the reason codes are there to make that review faster, not to replace it.',
  },
  {
    title: 'Explanations describe the model, not the borrower',
    plain: 'A reason code says how the model scored it, not what would change the outcome.',
    body:
      'TreeSHAP attributions are exact statements about how this ensemble reached this score. They are not causal claims about what would change an outcome, and should not be presented to an applicant as advice.',
  },
  {
    title: 'What it is not for',
    plain: 'A portfolio project, not a regulated system — not for real lending decisions.',
    body:
      'This is a portfolio engineering project. It is not a regulated credit-scoring system, carries no adverse-action notice generation, no audit trail and no model-risk documentation, and should not be used to make decisions about real people.',
  },
]

export function Limits() {
  const [open, setOpen] = useState(null)

  return (
    <section className="band band--ink-soft band--tight" id="limits">
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">11 · Limitations</span>
          <SplitReveal as="h2" className="display display--lg">
            What this model doesn’t know.
          </SplitReveal>
          <Rise>
            <p className="prose dim">
              A credit model that can’t state its own boundaries has no business near a lending
              decision. Tap any line for the technical detail.
            </p>
          </Rise>
        </header>

        <div className="limits">
          {LIMITS.map((item, index) => {
            const isOpen = open === index
            return (
              <Rise as="button" type="button" className={`limit ${isOpen ? 'is-open' : ''}`} key={item.title} delay={index * 0.03} onClick={() => setOpen(isOpen ? null : index)} aria-expanded={isOpen}>
                <span className="limit__row">
                  <span className="mono limit__index">0{index + 1}</span>
                  <span className="limit__body">
                    <span className="limit__title">{item.title}</span>
                    <span className="limit__plain dim">{item.plain}</span>
                  </span>
                  <span className="limit__toggle mono" aria-hidden="true">
                    {isOpen ? '−' : '+'}
                  </span>
                </span>
                {isOpen ? <span className="limit__detail dim">{item.body}</span> : null}
              </Rise>
            )
          })}
        </div>
      </div>
    </section>
  )
}
