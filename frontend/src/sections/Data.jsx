import { useMemo } from 'react'
import { Rise, SplitReveal } from '../components/Reveal'
import { int, pct } from '../lib/format'

const GROUP_ORDER = ['Applicant', 'Credit behaviour', 'Repayment history', 'Leverage']

export function Data({ model, metrics }) {
  const features = model?.features || []
  const rowsTrain = metrics?.dataset?.rows_train
  const rowsTest = metrics?.dataset?.rows_test
  const totalRows = rowsTrain && rowsTest ? rowsTrain + rowsTest : null
  const trainShare = totalRows ? rowsTrain / totalRows : 0.8

  const groups = useMemo(() => {
    const counts = GROUP_ORDER.map((name) => ({
      name,
      count: features.filter((f) => f.group === name).length,
    }))
    const max = Math.max(...counts.map((c) => c.count), 1)
    return counts.map((c) => ({ ...c, share: c.count / max }))
  }, [features])

  return (
    <section className="band band--paper" id="data">
      <div className="atmos atmos--dots" aria-hidden="true" />
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">03 · The data</span>
          <SplitReveal as="h2" className="display display--lg">
            What is it actually trained on?
          </SplitReveal>
          <Rise>
            <p className="prose">
              A public consumer-credit sample, not synthetic or scraped — the same "Give Me Some
              Credit" dataset used as a benchmark across the credit-risk literature.
            </p>
          </Rise>
        </header>

        <div className="data__grid">
          <Rise className="data__source card">
            <span className="mono dim">Source</span>
            <strong className="display display--sm">Kaggle — Give Me Some Credit</strong>
            <p className="dim data__note">
              Historical repayment records for {totalRows ? int(totalRows) : '149,730'} borrowers,
              each labelled with whether they went on to experience serious delinquency within two
              years.
            </p>
            <div className="data__stats">
              <div>
                <strong className="tabular">{totalRows ? int(totalRows) : '149,730'}</strong>
                <span className="mono dim">total records</span>
              </div>
              <div>
                <strong className="tabular">{features.length || 10}</strong>
                <span className="mono dim">input features</span>
              </div>
              <div>
                <strong className="tabular">2</strong>
                <span className="mono dim">outcome classes</span>
              </div>
            </div>
          </Rise>

          <Rise delay={0.06} className="data__split">
            <span className="mono dim">Train / test split</span>
            <div className="data__splitbar">
              <span className="data__splitbar-fill" style={{ width: `${trainShare * 100}%` }} />
            </div>
            <div className="data__splitlegend">
              <span>
                <b className="tabular">{rowsTrain ? int(rowsTrain) : '119,784'}</b> train ·{' '}
                {pct(trainShare, 0)}
              </span>
              <span>
                <b className="tabular">{rowsTest ? int(rowsTest) : '29,946'}</b> held out ·{' '}
                {pct(1 - trainShare, 0)}
              </span>
            </div>
            <p className="dim data__note">
              The test split is never touched during training or tuning — every metric shown later
              on this page comes from applications the model has not seen.
            </p>

            <span className="mono dim data__groups-label">Features by category</span>
            <div className="data__groups">
              {groups.map((g) => (
                <div className="data__group" key={g.name}>
                  <span className="data__group-name">{g.name}</span>
                  <span className="data__group-track">
                    <span className="data__group-fill" style={{ transform: `scaleX(${g.share})` }} />
                  </span>
                  <span className="mono dim tabular">{g.count}</span>
                </div>
              ))}
            </div>
          </Rise>
        </div>
      </div>
    </section>
  )
}
