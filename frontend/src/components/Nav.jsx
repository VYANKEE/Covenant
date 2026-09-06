import { useEffect, useRef, useState } from 'react'
import { gsap, prefersReducedMotion } from '../lib/motion'
import './nav.css'

const LINKS = [
  { id: 'problem', label: 'Overview' },
  { id: 'data', label: 'Data' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'performance', label: 'Performance' },
  { id: 'try-it', label: 'Try the model' },
]

export function Nav({ health, onScrollTo }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState('')
  const barRef = useRef(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const sections = LINKS.map((link) => document.getElementById(link.id)).filter(Boolean)
    if (!sections.length) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id)
        })
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 },
    )
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const bar = barRef.current
    if (!bar) return undefined
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const progress = max > 0 ? window.scrollY / max : 0
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    gsap.fromTo(
      '.nav',
      { yPercent: -100, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.9, ease: 'power3.out', delay: 0.2 },
    )
    return undefined
  }, [])

  useEffect(() => {
    document.body.classList.toggle('no-scroll', open)
    return () => document.body.classList.remove('no-scroll')
  }, [open])

  const go = (id) => {
    setOpen(false)
    onScrollTo(id)
  }

  const status = !health
    ? { tone: 'offline', label: 'API offline' }
    : health.model_loaded
      ? { tone: 'live', label: 'Model live' }
      : { tone: 'degraded', label: 'Degraded' }

  return (
    <header className={`nav ${scrolled ? 'nav--solid' : ''}`}>
      <div className="nav__inner shell">
        <button className="nav__brand" onClick={() => go('top')}>
          <span className="nav__mark" aria-hidden="true" />
          <span className="nav__word">Covenant</span>
        </button>

        <nav className="nav__links" aria-label="Sections">
          {LINKS.map((link) => (
            <button
              key={link.id}
              className={`nav__link ${active === link.id ? 'is-active' : ''}`}
              onClick={() => go(link.id)}
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="nav__right">
          <span className={`nav__status nav__status--${status.tone}`}>
            <i aria-hidden="true" />
            <span className="mono">{status.label}</span>
          </span>
          <button className="nav__cta" onClick={() => go('try-it')}>
            Try the model
          </button>
          <button
            className={`nav__burger ${open ? 'is-open' : ''}`}
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            <span />
            <span />
          </button>
        </div>
      </div>

      <div className="nav__progress" aria-hidden="true">
        <i ref={barRef} />
      </div>

      <div className={`nav__sheet ${open ? 'is-open' : ''}`}>
        {LINKS.map((link) => (
          <button key={link.id} onClick={() => go(link.id)}>
            <span className="display display--sm">{link.label}</span>
          </button>
        ))}
        <button onClick={() => go('try-it')} className="nav__sheet-cta">
          <span className="mono">Try the model →</span>
        </button>
      </div>
    </header>
  )
}
