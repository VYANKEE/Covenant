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
  })

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', error: null }))
    try {
      const health = await api.health()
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
      })
    } catch (error) {
      setState({
        status: 'error',
        health: null,
        model: null,
        metrics: null,
        metricsMessage: null,
        error,
      })
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return { ...state, reload: load }
}
