import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

// Mobile browsers resize the viewport when the address bar hides/shows on
// scroll. ScrollTrigger's default behaviour is to refresh on every resize,
// which — combined with a pinned section — can retrigger the same resize
// event and loop. This is GSAP's own documented fix for that class of
// "pinned section freezes on mobile" bug.
ScrollTrigger.config({ ignoreMobileResize: true })

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Split a string into word spans wrapped in line-clipping containers. */
export function splitWords(element) {
  if (!element || element.dataset.split === 'done') return []
  const original = element.textContent || ''
  const words = original.split(/\s+/).filter(Boolean)
  element.textContent = ''
  // The word spans below carry no real space characters between them (see
  // note inline), which would otherwise leave screen readers, Ctrl+F search
  // and copy-paste seeing the heading as one run-on word. aria-label
  // restores the real, correctly-spaced text as the accessible name; the
  // fragmented markup underneath is hidden from assistive tech.
  element.setAttribute('aria-label', original)
  const spans = words.map((word, index) => {
    const clip = document.createElement('span')
    clip.style.display = 'inline-block'
    clip.style.overflow = 'hidden'
    clip.style.verticalAlign = 'top'
    clip.setAttribute('aria-hidden', 'true')
    // A trailing space inside an inline-block is not a reliable way to get
    // word spacing: browsers drop trailing whitespace when computing an
    // inline-block's shrink-to-fit width, so the space silently collapses
    // to zero and every word runs into the next. An explicit margin on the
    // wrapper is not subject to that collapsing.
    if (index < words.length - 1) clip.style.marginRight = '0.28em'

    const inner = document.createElement('span')
    inner.style.display = 'inline-block'
    inner.style.willChange = 'transform'
    inner.textContent = word

    clip.appendChild(inner)
    element.appendChild(clip)
    return inner
  })
  element.dataset.split = 'done'
  return spans
}

/** Standard entrance: children rise into place as the block scrolls in. */
export function revealOnScroll(scope, selector = '[data-reveal]', options = {}) {
  if (!scope) return () => {}
  const targets = scope.querySelectorAll(selector)
  if (!targets.length) return () => {}

  if (prefersReducedMotion()) {
    gsap.set(targets, { opacity: 1, y: 0 })
    return () => {}
  }

  const tween = gsap.fromTo(
    targets,
    { y: options.distance ?? 28, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: options.duration ?? 0.9,
      ease: 'power3.out',
      stagger: options.stagger ?? 0.08,
      scrollTrigger: {
        trigger: scope,
        start: options.start ?? 'top 78%',
        once: true,
      },
    },
  )

  return () => {
    tween.scrollTrigger?.kill()
    tween.kill()
  }
}

export { gsap, ScrollTrigger }
