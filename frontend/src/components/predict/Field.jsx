import { useId, useState } from 'react'
import './predict.css'

const formatValue = (spec, value) => {
  if (spec.kind === 'ratio') return Number(value).toFixed(2)
  if (spec.kind === 'currency') return Number(value).toLocaleString('en-US')
  return String(Math.round(Number(value)))
}

export function Field({ spec, value, onChange, quantiles }) {
  const id = useId()
  const [open, setOpen] = useState(false)

  const clamp = (next) => Math.min(spec.maximum, Math.max(spec.minimum, next))
  const share = (value - spec.minimum) / (spec.maximum - spec.minimum || 1)

  // The p50 marker gives the user a reference point from the training portfolio.
  const median = quantiles?.p50
  const medianShare =
    median != null ? (median - spec.minimum) / (spec.maximum - spec.minimum || 1) : null

  return (
    <div className="field">
      <div className="field__head">
        <label htmlFor={id} className="field__label">
          {spec.label}
        </label>
        <div className="field__value">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            className="field__number tabular"
            value={value}
            min={spec.minimum}
            max={spec.maximum}
            step={spec.step}
            onChange={(event) => {
              const next = event.target.value === '' ? spec.minimum : Number(event.target.value)
              if (!Number.isNaN(next)) onChange(clamp(next))
            }}
          />
          {spec.unit === 'ratio' ? <span className="field__unit">×</span> : null}
        </div>
      </div>

      <div className="field__track">
        <input
          type="range"
          className="field__range"
          value={value}
          min={spec.minimum}
          max={spec.maximum}
          step={spec.step}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label={spec.label}
        />
        <span className="field__fill" style={{ transform: `scaleX(${Math.min(1, Math.max(0, share))})` }} />
        {medianShare != null && medianShare >= 0 && medianShare <= 1 ? (
          <span
            className="field__median"
            style={{ left: `${medianShare * 100}%` }}
            title={`Portfolio median: ${formatValue(spec, median)}`}
          />
        ) : null}
      </div>

      {spec.model_hint ? <p className="field__model-hint dim">{spec.model_hint}</p> : null}

      <div className="field__foot">
        <button
          type="button"
          className="field__hint"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? 'Hide detail' : 'More detail'}
        </button>
        {median != null ? (
          <span className="field__median-label mono">median {formatValue(spec, median)}</span>
        ) : null}
      </div>

      {open ? <p className="field__desc dim">{spec.description}</p> : null}
    </div>
  )
}
