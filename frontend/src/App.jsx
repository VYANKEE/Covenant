import { useCallback, useEffect, useRef } from 'react'
import Lenis from 'lenis'
import { Nav } from './components/Nav'
import { Hero } from './sections/Hero'
import { Problem } from './sections/Problem'
import { Data } from './sections/Data'
import { HowItWorks } from './sections/HowItWorks'
import { Signals } from './sections/Signals'
import { Evidence } from './sections/Evidence'
import { RocExplainer } from './sections/RocExplainer'
import { Asymmetry } from './sections/Asymmetry'
import { Underwrite } from './sections/Underwrite'
import { UnderTheHood } from './sections/UnderTheHood'
import { Limits } from './sections/Limits'
import { Closing } from './sections/Closing'
import { useModelData } from './lib/useModelData'
import { gsap, prefersReducedMotion, ScrollTrigger } from './lib/motion'
import './styles/global.css'
import './styles/sections.css'

export default function App() {
  const lenisRef = useRef(null)
  const { status, health, model, metrics, metricsMessage, error, waking, reload } = useModelData()

  useEffect(() => {
    if (prefersReducedMotion()) return undefined

    const lenis = new Lenis({ duration: 1.05, smoothWheel: true, touchMultiplier: 1.4 })
    lenisRef.current = lenis

    lenis.on('scroll', ScrollTrigger.update)
    const raf = (time) => lenis.raf(time * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(raf)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  // Layout shifts as data arrives; ScrollTrigger needs to be told.
  useEffect(() => {
    if (status !== 'ready') return undefined
    const timer = setTimeout(() => ScrollTrigger.refresh(), 220)
    return () => clearTimeout(timer)
  }, [status, metrics])

  const scrollTo = useCallback((id) => {
    const target = id === 'top' ? 0 : document.getElementById(id)
    if (target === 0) {
      if (lenisRef.current) lenisRef.current.scrollTo(0)
      else window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    if (!target) return
    if (lenisRef.current) lenisRef.current.scrollTo(target, { offset: -70 })
    else target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  return (
    <>
      <Nav health={health} onScrollTo={scrollTo} />

      <main>
        <Hero model={model} metrics={metrics} onScrollTo={scrollTo} />

        {status === 'loading' && waking ? (
          <div className="band band--paper-deep" role="status" aria-live="polite">
            <div className="shell">
              <div className="notice">
                <span className="mono">waking up the model server</span>
                <p className="prose">
                  The scoring API runs on a free hosting tier that sleeps when idle. The first
                  load takes about 30 seconds; the live figures below fill in as soon as it is up.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {status === 'error' && error ? (
          <div className="band band--paper-deep">
            <div className="shell">
              <div className="notice notice--error">
                <span className="mono">{error.code?.replace(/_/g, ' ') || 'unreachable'}</span>
                <p className="prose">{error.message}</p>
                <button className="btn btn--ghost btn--sm" onClick={reload}>
                  Retry
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <Problem metrics={metrics} />
        <Data model={model} metrics={metrics} />
        <HowItWorks />
        <Signals model={model} metrics={metrics} metricsMessage={metricsMessage} />
        <Evidence model={model} metrics={metrics} metricsMessage={metricsMessage} />
        <RocExplainer metrics={metrics} model={model} metricsMessage={metricsMessage} />
        <Asymmetry
          model={model}
          metricsAvailable={Boolean(metrics)}
          metricsMessage={metricsMessage}
        />
        <Underwrite model={model} metrics={metrics} health={health} onRetry={reload} />
        <UnderTheHood model={model} metrics={metrics} />
        <Limits />
        <Closing onScrollTo={scrollTo} health={health} />
      </main>
    </>
  )
}
