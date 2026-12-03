import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

/**
 * Single source of truth for everything the page renders about the model.
 * Health + model info are required; evaluation artefacts are optional and the
 * UI states plainly when they have not been exported instead of inventing them.
 */
export function useModelData() {
  const [state, setState] = useState({
    status: 'loading',
    health: null,
    model: null,
    metrics: null,
    metricsMessage: null,
    error: null,
    waking: false,
  })

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', error: null, waking: false }))
    // If the API has not answered within a few seconds, it is most likely
    // waking from sleep on the free hosting tier; tell the visitor instead of
    // showing empty numbers.
    const wakeTimer = setTimeout(() => {
      setState((prev) => (prev.status === 'loading' ? { ...prev, waking: true } : prev))
    }, 2500)
    try {
      let health
      for (let attempt = 1; ; attempt += 1) {
        try {
          health = await api.health()
          break
        } catch (err) {
          const retryable = err.code === 'timeout' || err.code === 'network_unreachable'
          if (!retryable || attempt >= 3) throw err
          setState((prev) => ({ ...prev, waking: true }))
        }
      }
      const model = await api.model()

      let metrics = null
      let metricsMessage = null
      if (model.metrics_available) {
        try {
          metrics = await api.metrics()
        } catch (err) {
          metricsMessage = err.message
        }
      } else {
        metricsMessage =
          'Evaluation artefacts have not been exported yet. Run the export cell in the notebook to populate the curves below.'
      }

      setState({
        status: 'ready',
        health,
        model,
        metrics,
        metricsMessage,
        error: null,
        waking: false,
      })
    } catch (error) {
      setState({
        status: 'error',
        health: null,
        model: null,
        metrics: null,
        metricsMessage: null,
        error,
        waking: false,
      })
    } finally {
      clearTimeout(wakeTimer)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return { ...state, reload: load }
}
