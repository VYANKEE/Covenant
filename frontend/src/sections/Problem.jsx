import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/motion'
import { Counter } from '../components/Counter'
import { Rise, SplitReveal } from '../components/Reveal'
import { pct } from '../lib/format'

/**
 * A 100-square grid where ~7 squares are marked. It makes the imbalance
 * physical: a model that just says "safe" for everyone gets 93 of these
 * right and still misses every borrower who matters.
 */
function ImbalanceGrid({ baseRate = 0.067 }) {
  const ref = useRef(null)
  const defaults = Math.round(baseRate * 100)
  const flagged = new Set(
    Array.from({ length: defaults }, (_, i) => (i * 13 + 7) % 100),
  )

  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    const cells = node.querySelectorAll('i')

    if (prefersReducedMotion()) {
      gsap.set(cells, { opacity: 1, scale: 1 })
      return undefined
    }

    const tween = gsap.fromTo(
      cells,
      { opacity: 0, scale: 0.4 },
      {
        opacity: 1,
        scale: 1,
        duration: 0.5,
        ease: 'power2.out',
        stagger: { each: 0.006, from: 'random' },
        scrollTrigger: { trigger: node, start: 'top 85%', once: true },
      },
    )
    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [baseRate])

  return (
    <div className="imbalance">
      <div className="imbalance__grid" ref={ref} aria-hidden="true">
        {Array.from({ length: 100 }).map((_, index) => (
          <i key={index} className={flagged.has(index) ? 'is-default' : ''} />
        ))}
      </div>
      <p className="mono imbalance__caption">
        100 borrowers · <b>{defaults}</b> go on to a serious delinquency
      </p>
    </div>
  )
}

export function Problem({ metrics }) {
  const baseRate = metrics?.dataset?.base_rate ?? 0.0668
  const accuracyOfNothing = 1 - baseRate

  return (
    <section className="band band--paper" id="problem">
      <div className="atmos" aria-hidden="true">
        <span className="atmos__glow" style={{ inset: 'auto -8% -20% auto', width: '42%', aspectRatio: 1, background: 'radial-gradient(circle, rgba(191,59,46,0.14), transparent 68%)' }} />
      </div>
      <div className="shell">
        <header className="sec-head">
          <span className="eyebrow sec-head__index">02 · The problem</span>
          <SplitReveal as="h2" className="display display--lg">
            Why does this matter?
          </SplitReveal>
          <Rise>
            <p className="prose">
              Most borrowers do not default. In this portfolio, {pct(baseRate, 1)} go on to a
              serious delinquency — the rest pay as agreed. That makes accuracy alone misleading.
            </p>
          </Rise>
        </header>

        <div className="problem__grid">
          <Rise className="problem__viz">
            <ImbalanceGrid baseRate={baseRate} />
          </Rise>

          <div className="problem__points">
            <Rise className="point" delay={0.05}>
              <h3 className="display display--sm">
                A model that predicts "safe" for everyone would still be right{' '}
                {pct(accuracyOfNothing, 1)} of the time.
              </h3>
              <p className="prose dim">
                That figure would look excellent on a slide — and would identify precisely zero
                of the borrowers who actually go on to default. Accuracy rewards a model for
                agreeing with the majority, not for finding the cases that matter.
              </p>
            </Rise>

            <Rise className="point" delay={0.1}>
              <h3 className="display display--sm">So the model is judged on separation, not accuracy.</h3>
              <p className="prose dim">
                What actually matters is whether the model can tell higher-risk borrowers apart
                from lower-risk ones, across every possible cut-off — that is what ROC-AUC
                measures, and it's covered in full further down.
              </p>
            </Rise>

            <Rise className="point" delay={0.15}>
              <h3 className="display display--sm">And the two mistakes are not equally costly.</h3>
              <p className="prose dim">
                Refusing a good borrower costs a margin. Approving one who defaults costs the
                principal. A useful system has to know the difference — that's what turns a
                probability into a decision, further down this page.
              </p>
            </Rise>
          </div>
        </div>

        <div className="problem__figures">
          <Figure
            value={<Counter value={baseRate * 100} decimals={2} suffix="%" />}
            label="Observed default rate"
            note="Held-out test split"
          />
          <Figure
            value={<Counter value={accuracyOfNothing * 100} decimals={1} suffix="%" />}
            label="Accuracy of predicting nothing"
            note="The number to distrust"
          />
          <Figure
            value={<Counter value={metrics?.dataset?.rows_train ?? 119784} separator />}
            label="Borrowers learned from"
            note="After cleaning"
          />
        </div>
      </div>
    </section>
  )
}

function Figure({ value, label, note }) {
  return (
    <Rise className="figure">
      <strong className="figure__value display display--md">{value}</strong>
      <span className="figure__label">{label}</span>
      <span className="mono figure__note dim">{note}</span>
    </Rise>
  )
}
