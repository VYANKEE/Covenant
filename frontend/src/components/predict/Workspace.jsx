import { useMemo, useRef, useState } from 'react'
import { api, ApiError } from '../../lib/api'
import { Field } from './Field'
import { ResultPanel } from './ResultPanel'
import './predict.css'

const LIVE_DEBOUNCE_MS = 380

const buildInitialValues = (features) =>
  features.reduce((acc, spec) => {
    acc[spec.name] = spec.default
    return acc
  }, {})

export function Workspace({ model, quantiles }) {
  const features = model?.features || []
  const groups = model?.groups || []

  const [values, setValues] = useState(() => buildInitialValues(features))
  const [status, setStatus] = useState('idle') // idle | scoring | done | error
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [activeExample, setActiveExample] = useState(null)
  const [updating, setUpdating] = useState(false)
  const outputRef = useRef(null)
  const liveRef = useRef(false)
  const liveTimer = useRef(null)

  const grouped = useMemo(() => {
    const map = new Map()
    groups.forEach((group) => map.set(group, []))
    features.forEach((spec) => {
      if (!map.has(spec.group)) map.set(spec.group, [])
      map.get(spec.group).push(spec)
    })
    return Array.from(map.entries()).filter(([, items]) => items.length)
  }, [features, groups])

  // Once a first result is on screen, this is the "what happens when the
  // applicant changes" simulation: every further edit re-runs the real
  // model, debounced, without discarding the result already showing.
  const runLive = (nextValues) => {
    clearTimeout(liveTimer.current)
    liveTimer.current = setTimeout(async () => {
      setUpdating(true)
      try {
        const payload = await api.score(nextValues)
        setResult(payload)
        setError(null)
      } catch (err) {
        // A live re-score failing quietly (e.g. one field briefly out of
        // range while typing) shouldn't blow away the last good result.
      } finally {
        setUpdating(false)
      }
    }, LIVE_DEBOUNCE_MS)
  }

  const update = (name, value) => {
    setActiveExample(null)
    setValues((prev) => {
      const next = { ...prev, [name]: value }
      if (liveRef.current) runLive(next)
      return next
    })
  }

  const loadExample = (example) => {
    const next = { ...buildInitialValues(features), ...example.values }
    setValues(next)
    setActiveExample(example.id)
    setError(null)
    if (liveRef.current) {
      runLive(next)
    } else {
      setResult(null)
      setStatus('idle')
    }
  }

  const reset = () => {
    clearTimeout(liveTimer.current)
    liveRef.current = false
    setValues(buildInitialValues(features))
    setResult(null)
    setStatus('idle')
    setError(null)
    setActiveExample(null)
    setUpdating(false)
  }

  const submit = async (event) => {
    event.preventDefault()
    setStatus('scoring')
    setError(null)

    // A visible processing beat — the request itself is single-digit milliseconds.
    const started = Date.now()
    try {
      const payload = await api.score(values)
      const elapsed = Date.now() - started
      if (elapsed < 650) await new Promise((resolve) => setTimeout(resolve, 650 - elapsed))
      setResult(payload)
      setStatus('done')
      liveRef.current = true

      // Stacked layout: the result lands below the form, so bring it into view.
      if (window.matchMedia('(max-width: 1079px)').matches) {
        requestAnimationFrame(() =>
          outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        )
      }
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError('Unexpected failure.'))
      setStatus('error')
    }
  }

  if (!features.length) return null

  return (
    <div className="workspace">
      <form className="workspace__form" onSubmit={submit}>
        <div className="workspace__examples">
          <span className="mono dim">Start from a sample</span>
          <div className="workspace__example-list">
            {(model.examples || []).map((example) => (
              <button
                key={example.id}
                type="button"
                className={`chip ${activeExample === example.id ? 'is-active' : ''}`}
                onClick={() => loadExample(example)}
                title={example.note}
              >
                {example.label}
              </button>
            ))}
            <button type="button" className="chip chip--quiet" onClick={reset}>
              Reset
            </button>
          </div>
        </div>

        {grouped.map(([group, items]) => (
          <fieldset className="workspace__group" key={group}>
            <legend className="mono workspace__legend">{group}</legend>
            <div className="workspace__fields">
              {items.map((spec) => (
                <Field
                  key={spec.name}
                  spec={spec}
                  value={values[spec.name]}
                  onChange={(value) => update(spec.name, value)}
                  quantiles={quantiles?.[spec.name]}
                />
              ))}
            </div>
          </fieldset>
        ))}

        <div className="workspace__submit">
          <button type="submit" className="workspace__run" disabled={status === 'scoring'}>
            <span>{status === 'scoring' ? 'Scoring…' : liveRef.current ? 'Re-run decision' : 'Run decision'}</span>
            <i aria-hidden="true" />
          </button>
          <p className="mono dim workspace__submit-note">
            {liveRef.current
              ? 'Live — every change above re-scores automatically'
              : 'POST /api/score → calibrated model → policy bands'}
          </p>
        </div>
      </form>

      <div className="workspace__output" ref={outputRef}>
        {status === 'idle' ? (
          <div className="workspace__idle">
            <p className="display display--sm">Awaiting an application.</p>
            <p className="prose dim">
              Adjust the profile on the left, or start from a sample. Every figure that appears
              here is returned by the trained model running server-side — nothing on this page is
              precomputed.
            </p>
          </div>
        ) : null}

        {status === 'scoring' ? (
          <div className="workspace__loading">
            <div className="workspace__pulse" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <p className="mono">Running inference</p>
          </div>
        ) : null}

        {status === 'error' && error ? (
          <div className="workspace__error" role="alert">
            <span className="mono">{error.code.replace(/_/g, ' ')}</span>
            <p className="prose">{error.message}</p>
            {Array.isArray(error.details) ? (
              <ul className="workspace__error-list">
                {error.details.map((detail) => (
                  <li key={detail.field}>
                    <code>{detail.field}</code> — {detail.message}
                  </li>
                ))}
              </ul>
            ) : null}
            <button className="chip" onClick={() => setStatus('idle')}>
              Dismiss
            </button>
          </div>
        ) : null}

        {status === 'done' ? (
          <ResultPanel result={result} onReset={reset} updating={updating} />
        ) : null}
      </div>
    </div>
  )
}
