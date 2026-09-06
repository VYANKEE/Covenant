import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion, splitWords } from '../lib/motion'

/**
 * Word-by-word clip reveal for editorial headlines.
 * Falls back to a plain, fully visible heading when motion is reduced.
 */
export function SplitReveal({
  as: Tag = 'h2',
  children,
  className = '',
  delay = 0,
  stagger = 0.045,
  start = 'top 82%',
}) {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return undefined

    if (prefersReducedMotion()) {
      gsap.set(node, { opacity: 1 })
      return undefined
    }

    const words = splitWords(node)
    if (!words.length) return undefined

    gsap.set(node, { opacity: 1 })
    const tween = gsap.fromTo(
      words,
      { yPercent: 118 },
      {
        yPercent: 0,
        duration: 1.05,
        ease: 'power4.out',
        stagger,
        delay,
        scrollTrigger: { trigger: node, start, once: true },
      },
    )

    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [delay, stagger, start])

  return (
    <Tag ref={ref} className={className} style={{ opacity: 0 }}>
      {children}
    </Tag>
  )
}

/** Simple rise-in wrapper used for paragraphs, cards and figures. */
export function Rise({ children, className = '', delay = 0, y = 26, as: Tag = 'div', ...rest }) {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return undefined

    if (prefersReducedMotion()) {
      gsap.set(node, { opacity: 1, y: 0 })
      return undefined
    }

    const tween = gsap.fromTo(
      node,
      { opacity: 0, y },
      {
        opacity: 1,
        y: 0,
        duration: 0.95,
        ease: 'power3.out',
        delay,
        scrollTrigger: { trigger: node, start: 'top 88%', once: true },
      },
    )

    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [delay, y])

  return (
    <Tag ref={ref} className={className} style={{ opacity: 0 }} {...rest}>
      {children}
    </Tag>
  )
}
