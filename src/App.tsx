import { useCallback, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { MouseKeyboardSource } from './input/MouseKeyboardSource'
import { useCosmosStore } from './store/useCosmosStore'
import { useSimulationStore } from './store/useSimulationStore'
import { WebGLErrorBoundary } from './ui/WebGLErrorBoundary'
import { WebSocketGestureSource } from './input/WebSocketGestureSource'
import { EnvironmentNavigation } from './ui/EnvironmentNavigation'
import { SimulationControls } from './ui/SimulationControls'
import { GalaxyCollisionControls } from './ui/GalaxyCollisionControls'
import { SolarSystemControls } from './ui/SolarSystemControls'
import { BlackHoleControls } from './ui/BlackHoleControls'
import { NebulaControls } from './ui/NebulaControls'
import {
  ENVIRONMENT_CATALOG,
  type ImplementedEnvironmentId,
} from './universe/catalog'
import { useGalaxyCollisionStore } from './store/useGalaxyCollisionStore'
import { useSolarSystemStore } from './store/useSolarSystemStore'
import { useBlackHoleStore } from './store/useBlackHoleStore'
import { useNebulaStore } from './store/useNebulaStore'
import { UniverseScene } from './universe/UniverseScene'
import './App.css'

function TrackingFeedback() {
  const connectionStatus = useCosmosStore((state) => state.connectionStatus)
  const interactionActive = useCosmosStore((state) => state.interactionActive)
  const trackedHands = useCosmosStore((state) => state.trackedHands)
  const trackingFps = useCosmosStore((state) => state.trackingFps)
  const networkLatencyMs = useCosmosStore((state) => state.networkLatencyMs)
  const statusText =
    connectionStatus === 'connected'
      ? trackedHands.length > 0
        ? `WS LIVE · ${trackedHands.length} HAND${trackedHands.length === 1 ? '' : 'S'}`
        : 'WS ONLINE · NO HAND'
      : connectionStatus === 'connecting'
        ? 'CONNECTING TO VISION'
        : 'WS OFFLINE · MOUSE READY'

  return (
    <>
      <div className="tracking-status" aria-live="polite">
        <span
          className={`tracking-status__dot tracking-status__dot--${connectionStatus}`}
        />
        <span>{statusText}</span>
        {connectionStatus === 'connected' && (
          <span className="tracking-status__mode">
            {interactionActive ? 'INTERACTION ACTIVE' : 'OPEN PALM TO ACTIVATE'}
          </span>
        )}
        {connectionStatus === 'connected' && trackingFps > 0 && (
          <span className="tracking-status__fps">
            {trackingFps.toFixed(0)} FPS · {networkLatencyMs} MS
          </span>
        )}
      </div>
      <div className="hand-feedback" aria-hidden="true">
        {trackedHands.map((hand, index) => (
          <div
            className={`hand-feedback__cursor hand-feedback__cursor--${hand.gesture.toLowerCase()}`}
            key={`${hand.handedness}-${index}`}
            style={{
              left: `${hand.position.x * 100}%`,
              top: `${hand.position.y * 100}%`,
            }}
          >
            <span className="hand-feedback__ring" />
            <span className="hand-feedback__label">
              {hand.handedness} · {hand.gesture.replaceAll('_', ' ')}
            </span>
          </div>
        ))}
      </div>
    </>
  )
}

function GestureReadout() {
  const actionLabel = useCosmosStore((state) => state.actionLabel)
  const activeEnvironmentId = useCosmosStore((state) => state.activeEnvironmentId)
  const connectionStatus = useCosmosStore((state) => state.connectionStatus)
  const trackedHands = useCosmosStore((state) => state.trackedHands)
  const environment = ENVIRONMENT_CATALOG[activeEnvironmentId]
  const gestureLabel =
    connectionStatus === 'connected' && trackedHands.length > 0
      ? trackedHands
          .map((hand) => `${hand.handedness} ${hand.gesture.replaceAll('_', ' ')}`)
          .join(' · ')
      : actionLabel
  const classification =
    activeEnvironmentId === 'galaxy-collision-simulator'
      ? 'SIMPLIFIED INTERACTIVE GRAVITY · NOT A SCIENTIFIC N-BODY MODEL'
      : activeEnvironmentId === 'solar-system-explorer'
        ? 'KEPLERIAN ORBITS · DISTANCES NOT TO SCALE'
        : activeEnvironmentId === 'black-hole-laboratory'
          ? 'SCHWARZSCHILD SCALES · PSEUDO-NEWTONIAN PARTICLE · LENSING APPROXIMATION'
          : activeEnvironmentId === 'nebula-laboratory'
            ? 'SEEDED PROCEDURAL ART · COLLAPSE IS AN ILLUSTRATIVE APPROXIMATION'
        : 'PROCEDURAL ART · NOT OBSERVATIONAL DATA'

  return (
    <section className="scene-readout" aria-live="polite">
      <span className="scene-readout__eyebrow">{environment.name.toUpperCase()}</span>
      <span className="scene-readout__gesture">{gestureLabel}</span>
      <span className="scene-readout__classification">{classification}</span>
    </section>
  )
}

function App() {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const storeDispatch = useCosmosStore((state) => state.dispatchAction)
  const activeEnvironmentId = useCosmosStore(
    (state) => state.activeEnvironmentId,
  )
  const dispatchAction = useCallback(
    (action: Parameters<typeof storeDispatch>[0]) => {
      const collisionStore = useGalaxyCollisionStore.getState()
      if (action.type === 'collisionSelectGalaxy') {
        collisionStore.selectGalaxy(action.galaxy)
        return
      }
      if (action.type === 'collisionMoveGalaxy') {
        collisionStore.moveGalaxy(action.galaxy, action.deltaX, action.deltaZ)
        return
      }
      if (action.type === 'collisionAdjustSeparation') {
        collisionStore.adjustSeparation(action.delta)
        return
      }
      if (action.type === 'collisionGravityPulse') {
        collisionStore.triggerGravityPulse()
        return
      }
      const currentEnvironment =
        action.type === 'navigateEnvironment' ||
        action.type === 'navigateBack'
          ? useCosmosStore.getState().activeEnvironmentId
          : null
      storeDispatch(action)
      if (action.type === 'reset') {
        useSimulationStore.getState().reset()
        if (
          useCosmosStore.getState().activeEnvironmentId ===
          'galaxy-collision-simulator'
        ) {
          useGalaxyCollisionStore.getState().reset()
        } else if (
          useCosmosStore.getState().activeEnvironmentId ===
          'solar-system-explorer'
        ) {
          useSolarSystemStore.getState().reset()
        } else if (
          useCosmosStore.getState().activeEnvironmentId ===
          'black-hole-laboratory'
        ) {
          useBlackHoleStore.getState().reset()
        } else if (
          useCosmosStore.getState().activeEnvironmentId ===
          'nebula-laboratory'
        ) {
          useNebulaStore.getState().reset()
        }
      } else if (
        (action.type === 'navigateEnvironment' &&
          action.environmentId !== currentEnvironment) ||
        (action.type === 'navigateBack' &&
          useCosmosStore.getState().activeEnvironmentId !== currentEnvironment)
      ) {
        useSimulationStore.getState().reset()
        storeDispatch({ type: 'setExpansion', direction: 0 })
      }
    },
    [storeDispatch],
  )
  const handleEnvironmentSelect = useCallback(
    (environmentId: ImplementedEnvironmentId) => {
      dispatchAction({ type: 'navigateEnvironment', environmentId })
    },
    [dispatchAction],
  )
  const handleReset = useCallback(
    () => dispatchAction({ type: 'reset' }),
    [dispatchAction],
  )

  useEffect(() => {
    if (!canvas) return

    const source = new MouseKeyboardSource(dispatchAction)
    source.attach(canvas)
    return () => source.detach()
  }, [canvas, dispatchAction])

  useEffect(() => {
    const source = new WebSocketGestureSource(dispatchAction, {
      getActiveEnvironmentId: () =>
        useCosmosStore.getState().activeEnvironmentId,
      onConnectionChange: (status) =>
        dispatchAction({ type: 'connectionStatus', status }),
      onMessage: (message) => dispatchAction({ type: 'gestureUpdate', message }),
    })
    source.connect()
    return () => source.disconnect()
  }, [dispatchAction])

  return (
    <main className="cosmos">
      <WebGLErrorBoundary
        fallback={
          <div className="render-error" role="status">
            <span>3D RENDERING UNAVAILABLE</span>
            <p>Enable WebGL or hardware acceleration, then reload COSMOS.</p>
          </div>
        }
      >
        <Canvas
          className="cosmos__canvas"
          camera={{ position: [0, 3.4, 10.5], fov: 47, near: 0.1, far: 120 }}
          dpr={[1, 1.75]}
          gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => setCanvas(gl.domElement)}
        >
          <UniverseScene />
        </Canvas>
      </WebGLErrorBoundary>

      <header className="hud">
        <div className="brand-group">
          <a className="wordmark" href="/" aria-label="COSMOS home">
            COSMOS<span className="wordmark__period">.</span>
          </a>
          <EnvironmentNavigation onSelect={handleEnvironmentSelect} />
        </div>
        <TrackingFeedback />
      </header>

      <GestureReadout />
      {activeEnvironmentId === 'galaxy-collision-simulator' && (
        <GalaxyCollisionControls onRestoreDefaults={handleReset} />
      )}
      {activeEnvironmentId === 'solar-system-explorer' && (
        <SolarSystemControls onRestoreDefaults={handleReset} />
      )}
      {activeEnvironmentId === 'black-hole-laboratory' && (
        <BlackHoleControls onRestoreDefaults={handleReset} />
      )}
      {activeEnvironmentId === 'nebula-laboratory' && (
        <NebulaControls onRestoreDefaults={handleReset} />
      )}

      <footer className="controls">
        <p>
          {activeEnvironmentId === 'galaxy-collision-simulator'
            ? 'DRAG TO ORBIT · SCROLL TO SCALE · CLICK TO SELECT'
            : activeEnvironmentId === 'solar-system-explorer'
              ? 'DRAG TO ROTATE · SCROLL TO ZOOM · CLICK A BODY TO INSPECT'
              : activeEnvironmentId === 'black-hole-laboratory'
                ? 'DRAG TO ORBIT · SCROLL TO SCALE · CLICK FEATURES TO LEARN'
                : activeEnvironmentId === 'nebula-laboratory'
                  ? 'DRAG TO ROTATE · SCROLL TO SCALE · OPEN PALM TO DISPERSE'
                : 'DRAG TO ORBIT · SCROLL TO SCALE · W / S TO BREATHE'}
        </p>
        <SimulationControls onReset={handleReset} />
      </footer>
    </main>
  )
}

export default App
