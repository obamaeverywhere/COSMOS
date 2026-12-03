import { Suspense } from 'react'
import { Html } from '@react-three/drei'
import { useCosmosStore } from '../store/useCosmosStore'
import { useSimulationStore } from '../store/useSimulationStore'
import {
  ENVIRONMENT_REGISTRY,
} from './registry'

export function UniverseScene() {
  const environmentId = useCosmosStore((state) => state.activeEnvironmentId)
  const paused = useSimulationStore((state) => state.paused)
  const speed = useSimulationStore((state) => state.speed)
  const resetVersion = useSimulationStore((state) => state.resetVersion)
  const definition = ENVIRONMENT_REGISTRY[environmentId]
  const Scene = definition.component

  if (definition.loadingState === 'loading') {
    return (
      <Html center>
        <div className="environment-loading" role="status">
          PREPARING {definition.name.toUpperCase()}
        </div>
      </Html>
    )
  }
  if (definition.loadingState === 'unavailable' || !Scene) return null

  return (
    <Suspense
      fallback={
        <Html center>
          <div className="environment-loading" role="status">
            LOADING {definition.name.toUpperCase()}
          </div>
        </Html>
      }
    >
      <Scene
        key={environmentId}
        environmentId={environmentId}
        configuration={definition.defaultConfiguration}
        simulation={{ paused, speed, resetVersion }}
      />
    </Suspense>
  )
}
