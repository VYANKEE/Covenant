const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, { code = 'request_failed', details = null, status = 0 } = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.details = details
    this.status = status
  }
}

const TIMEOUT_MS = 15000

// The hosted API runs on a free tier that sleeps when idle; the first request
// after a sleep can take ~30s while it wakes, so the health check waits longer.
const WAKE_TIMEOUT_MS = 60000

async function request(path, { method = 'GET', body, signal, timeoutMs = TIMEOUT_MS } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  if (signal) signal.addEventListener('abort', () => controller.abort(), { once: true })

  let response
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (err) {
    clearTimeout(timer)
    if (err.name === 'AbortError') {
      throw new ApiError(
        'The scoring service did not respond in time. Check that the API is running.',
        { code: 'timeout' },
      )
    }
    throw new ApiError(
      'Could not reach the scoring service. Start the backend with `uvicorn app.main:app --reload` in the backend folder.',
      { code: 'network_unreachable' },
    )
  }
  clearTimeout(timer)

  let payload = null
  const text = await response.text()
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    const envelope = payload?.error
    throw new ApiError(envelope?.message || `Request failed (${response.status}).`, {
      code: envelope?.code || 'request_failed',
      details: envelope?.details ?? null,
      status: response.status,
    })
  }

  return payload
}

export const api = {
  health: () => request('/api/health', { timeoutMs: WAKE_TIMEOUT_MS }),
  model: () => request('/api/model'),
  metrics: () => request('/api/metrics'),
  score: (application) => request('/api/score', { method: 'POST', body: application }),
  simulatePolicy: (lgd, nim) =>
    request('/api/policy/simulate', { method: 'POST', body: { lgd, nim } }),
}
