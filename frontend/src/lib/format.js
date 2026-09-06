export const pct = (value, digits = 1) =>
  value === null || value === undefined || Number.isNaN(value)
    ? '—'
    : `${(value * 100).toFixed(digits)}%`

export const num = (value, digits = 3) =>
  value === null || value === undefined || Number.isNaN(value)
    ? '—'
    : Number(value).toFixed(digits)

export const int = (value) =>
  value === null || value === undefined || Number.isNaN(value)
    ? '—'
    : Math.round(value).toLocaleString('en-US')

export const money = (value) =>
  value === null || value === undefined || Number.isNaN(value)
    ? '—'
    : Math.round(value).toLocaleString('en-US')

export const ratio = (value, digits = 2) =>
  value === null || value === undefined || Number.isNaN(value)
    ? '—'
    : Number(value).toFixed(digits)

export const BAND_META = {
  APPROVE: { label: 'Approve', color: 'var(--moss-soft)', tone: 'moss' },
  REVIEW: { label: 'Review', color: 'var(--amber)', tone: 'amber' },
  REJECT: { label: 'Decline', color: 'var(--signal)', tone: 'signal' },
}
