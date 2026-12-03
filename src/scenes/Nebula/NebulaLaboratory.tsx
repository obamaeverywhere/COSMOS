import { useEffect, useMemo, useRef } from 'react'
import { Stars } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCosmosStore } from '../../store/useCosmosStore'
import { useNebulaStore } from '../../store/useNebulaStore'
import type { EnvironmentSceneProps } from '../../universe/catalog'
import {
  generateNebula,
  NebulaSimulation,
} from './NebulaMechanics'
import {
  createNebulaResources,
  disposeNebulaResources,
} from './NebulaResources'

export function NebulaLaboratory({
  environmentId,
  configuration,
  simulation: simulationControls,
}: EnvironmentSceneProps) {
  if (environmentId !== 'nebula-laboratory') {
    throw new TypeError(
      'NebulaLaboratory can only render in its registered environment.',
    )
  }
  if (configuration.environmentId !== 'nebula-laboratory') {
    throw new TypeError(
      'Nebula Laboratory requires its own environment configuration.',
    )
  }

  const cloudRoot = useRef<THREE.Group>(null)
  const particleCount = useNebulaStore((state) => state.particleCount)
  const showEmbeddedStars = useNebulaStore(
    (state) => state.showEmbeddedStars,
  )
  const showDust = useNebulaStore((state) => state.showDust)
  const seed = useNebulaStore((state) => state.seed)
  const collapseStage = useNebulaStore((state) => state.collapseStage)
  const generation = useMemo(
    () => generateNebula(seed, particleCount),
    [particleCount, seed],
  )
  const nebulaSimulation = useMemo(
    () => {
      const instance = new NebulaSimulation(generation)
      instance.setCollapseStage(useNebulaStore.getState().collapseStage)
      return instance
    },
    [generation],
  )
  const resources = useMemo(
    () => createNebulaResources(generation, nebulaSimulation.positions),
    [generation, nebulaSimulation],
  )
  const resourcesRef = useRef(resources)
  const lastResetVersion = useRef(useNebulaStore.getState().resetVersion)
  const lastStartVersion = useRef(
    useNebulaStore.getState().collapseStartVersion,
  )

  useEffect(() => {
    resourcesRef.current = resources
    return () =>
      disposeNebulaResources([
        ...resources.geometries,
        ...resources.materials,
      ])
  }, [resources])

  useFrame((_, delta) => {
    const activeResources = resourcesRef.current
    const view = useCosmosStore.getState()
    const settings = useNebulaStore.getState()
    if (settings.resetVersion !== lastResetVersion.current) {
      nebulaSimulation.reset()
      lastResetVersion.current = settings.resetVersion
      lastStartVersion.current = settings.collapseStartVersion
    } else if (
      settings.collapseStartVersion !== lastStartVersion.current
    ) {
      nebulaSimulation.startCollapse()
      lastStartVersion.current = settings.collapseStartVersion
      settings.setCollapseStage(1)
    }

    const stage = nebulaSimulation.advance(
      delta,
      simulationControls.speed,
      simulationControls.paused,
      settings,
      view.expansionDirection,
    )
    if (stage !== settings.collapseStage) settings.setCollapseStage(stage)

    const root = cloudRoot.current
    if (root) {
      root.rotation.x = THREE.MathUtils.damp(
        root.rotation.x,
        view.rotationX,
        5,
        delta,
      )
      root.rotation.y = THREE.MathUtils.damp(
        root.rotation.y,
        view.rotationY,
        5,
        delta,
      )
      const targetScale = settings.cloudScale * view.scale
      root.scale.setScalar(
        THREE.MathUtils.damp(root.scale.x, targetScale, 5, delta),
      )
    }

    activeResources.cloudGeometry.getAttribute('position').needsUpdate = true
    activeResources.cloudMaterial.uniforms.uTime.value =
      nebulaSimulation.elapsedSeconds
    activeResources.cloudMaterial.uniforms.uTurbulence.value =
      settings.turbulence
    activeResources.cloudMaterial.uniforms.uCloudDensity.value =
      settings.density
    activeResources.cloudMaterial.uniforms.uTemperatureView.value =
      settings.temperatureVisualization ? 1 : 0
    activeResources.cloudMaterial.uniforms.uIonizationIntensity.value =
      settings.ionizationIntensity
  })

  return (
    <>
      <color attach="background" args={['#05060f']} />
      <ambientLight intensity={0.12} />
      <Stars
        count={1_500}
        depth={55}
        fade
        factor={1.2}
        radius={80}
        saturation={0.1}
        speed={simulationControls.paused ? 0 : 0.035 * simulationControls.speed}
      />
      <group ref={cloudRoot}>
        <points
          dispose={null}
          frustumCulled={false}
          geometry={resources.cloudGeometry}
          material={resources.cloudMaterial}
        />
        <points
          dispose={null}
          geometry={resources.dustGeometry}
          material={resources.dustMaterial}
          visible={showDust}
        />
        <points
          dispose={null}
          geometry={resources.starGeometry}
          material={resources.starMaterial}
          visible={showEmbeddedStars}
        />
        <mesh position={[0.15, 0.25, -0.15]} visible={collapseStage === 3}>
          <sphereGeometry args={[0.22, 20, 16]} />
          <meshBasicMaterial
            color="#fff0bd"
            toneMapped={false}
          />
        </mesh>
        <mesh
          position={[0.15, 0.25, -0.15]}
          scale={0.48}
          visible={collapseStage === 3}
        >
          <sphereGeometry args={[1, 20, 16]} />
          <meshBasicMaterial
            blending={THREE.AdditiveBlending}
            color="#ff9d45"
            depthWrite={false}
            opacity={0.18}
            transparent
            toneMapped={false}
          />
        </mesh>
      </group>
    </>
  )
}
