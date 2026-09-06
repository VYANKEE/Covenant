import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/motion'
import { SplitReveal } from '../components/Reveal'

export function Closing({ onScrollTo, health }) {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node || prefersReducedMotion()) return undefined
    const tween = gsap.to(node.querySelector('.closing__glow'), {
      yPercent: -20,
      ease: 'none',
      scrollTrigger: { trigger: node, start: 'top bottom', end: 'bottom top', scrub: 0.8 },
    })
    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [])

  return (
    <section className="band band--ink closing" ref={ref}>
      <span className="closing__glow" aria-hidden="true" />
      <div className="shell closing__inner">
        <SplitReveal as="p" className="display display--xl closing__line">
          See the risk. Then decide.
        </SplitReveal>
        <p className="lede closing__lede dim">
          Covenant is a working system, not a mockup — a real calibrated model behind a real API,
          scoring whatever you enter above.
        </p>

        <div className="closing__actions">
          <button className="btn btn--primary" onClick={() => onScrollTo('try-it')}>
            Try the model
          </button>
          <button className="btn btn--ghost" onClick={() => onScrollTo('under-the-hood')}>
            See the architecture
          </button>
        </div>

        <footer className="closing__foot">
          <div>
            <span className="mono dim">Covenant</span>
            <p className="dim">
              Cost-sensitive credit-risk decisioning. Model trained on the Kaggle "Give Me Some
              Credit" dataset; served by FastAPI; interface built with React.
            </p>
          </div>
          <dl className="closing__meta">
            <div>
              <dt className="mono dim">API</dt>
              <dd>{health?.model_loaded ? 'live' : 'offline'}</dd>
            </div>
            <div>
              <dt className="mono dim">Version</dt>
              <dd>{health?.version || '—'}</dd>
            </div>
            <div>
              <dt className="mono dim">Not for</dt>
              <dd>real lending decisions</dd>
            </div>
          </dl>
        </footer>
      </div>
    </section>
  )
}
