import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'
import { useCosmosStore } from '../../store/useCosmosStore'
import type { EnvironmentConfiguration, EnvironmentSceneProps } from '../../universe/catalog'
import {
  DEFAULT_OBSERVATORY_GENERATION,
  generateGalaxyParticles,
} from './GalaxyGeneration'
import { galaxyFragmentShader, galaxyVertexShader } from './GalaxyShaders'
import { ParticlePhysics, type ParticleForceField } from './ParticlePhysics'

const MAX_PHYSICS_STEP = 1 / 30
const MAX_SIMULATION_CATCH_UP = 1 / 15

function getGalaxyConfiguration(configuration: EnvironmentConfiguration) {
  if (configuration.environmentId !== 'galactic-observatory') {
    throw new TypeError(
      'The Galactic Observatory requires its own environment configuration.',
    )
  }
  if (
    !Number.isInteger(configuration.particleCount) ||
    configuration.particleCount < 1 ||
    !Number.isInteger(configuration.armCount) ||
    configuration.armCount < 2
  ) {
    throw new RangeError('Galaxy particle and arm counts must be valid integers.')
  }
  return configuration
}

export function Galaxy({
  environmentId,
  configuration,
  simulation,
}: EnvironmentSceneProps) {
  if (environmentId !== 'galactic-observatory') {
    throw new TypeError('Galaxy can only render in the Galactic Observatory.')
  }
  const galaxyConfiguration = getGalaxyConfiguration(configuration)
  const group = useRef<THREE.Group>(null)
  const points = useRef<THREE.Points>(null)
  const material = useRef<THREE.ShaderMaterial>(null)
  const shockwaveRing = useRef<THREE.Mesh>(null)
  const shockwaveMaterial = useRef<THREE.MeshBasicMaterial>(null)
  const simulationTime = useRef(0)
  const generated = useMemo(
    () =>
      generateGalaxyParticles({
        ...DEFAULT_OBSERVATORY_GENERATION,
        particleCount: galaxyConfiguration.particleCount,
        armCount: galaxyConfiguration.armCount,
      }),
    [galaxyConfiguration.armCount, galaxyConfiguration.particleCount],
  )
  const geometry = useMemo(() => {
    const result = new THREE.BufferGeometry()
    result.setAttribute(
      'position',
      new THREE.BufferAttribute(generated.positions, 3),
    )
    result.setAttribute('aColor', new THREE.BufferAttribute(generated.colors, 3))
    result.setAttribute('aSize', new THREE.BufferAttribute(generated.sizes, 1))
    result.setAttribute(
      'aTidal',
      new THREE.BufferAttribute(generated.tidalStress, 1),
    )
    return result
  }, [generated])
  const positionData = useMemo(() => {
    const attribute = geometry.getAttribute('position')
    const positions = attribute.array
    if (!(positions instanceof Float32Array)) {
      throw new TypeError('Galaxy position attribute must use Float32Array.')
    }
    return positions
  }, [geometry])
  const physics = useMemo(
    () => new ParticlePhysics(positionData),
    [positionData],
  )
  const forceFields = useRef<ParticleForceField[]>(
    Array.from({ length: 2 }, () => ({
        active: false,
        mode: 'attract',
        x: 0,
        y: 0,
        z: 0,
        radius: 2.2,
        strength: 0,
        swirl: 0,
    })),
  )
  const shockwaveCooldown = useRef(0)
  const previousTwoHandVelocity = useRef(0)
  const lastResetVersion = useRef(simulation.resetVersion)

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((state, delta) => {
    const currentGroup = group.current
    const currentMaterial = material.current
    if (!currentGroup || !currentMaterial) return

    const controls = useCosmosStore.getState()
    let positionsChanged = false
    if (simulation.resetVersion !== lastResetVersion.current) {
      physics.reset()
      shockwaveCooldown.current = 0
      previousTwoHandVelocity.current = 0
      simulationTime.current = 0
      lastResetVersion.current = simulation.resetVersion
      positionsChanged = true
    }

    currentGroup.rotation.x = THREE.MathUtils.damp(
      currentGroup.rotation.x,
      controls.rotationX,
      7,
      delta,
    )
    currentGroup.rotation.y = THREE.MathUtils.damp(
      currentGroup.rotation.y,
      controls.rotationY,
      7,
      delta,
    )
    currentGroup.scale.setScalar(
      THREE.MathUtils.damp(currentGroup.scale.x, controls.scale, 7, delta),
    )

    for (let index = 0; index < forceFields.current.length; index += 1) {
      const field = forceFields.current[index]
      const hand = controls.trackedHands[index]
      field.active = false
      if (!hand) continue

      if (hand.gesture === 'PINCH' || hand.gesture === 'OPEN_PALM') {
        field.active = true
        field.mode = hand.gesture === 'PINCH' ? 'attract' : 'repel'
        field.x = (hand.position.x - 0.5) * 10
        field.y = 0
        field.z = (hand.position.y - 0.5) * 8
        field.radius = hand.gesture === 'PINCH' ? 2 : 2.6
        field.strength = hand.gesture === 'PINCH' ? 18 : 13
        field.swirl = hand.gesture === 'PINCH' ? 3.5 : 0
      }
    }

    if (!simulation.paused) {
      const simulationDelta = Math.min(
        delta * simulation.speed,
        MAX_SIMULATION_CATCH_UP,
      )
      shockwaveCooldown.current = Math.max(
        0,
        shockwaveCooldown.current - simulationDelta,
      )
      const twoHandsExpanding =
        controls.twoHandGesture === 'EXPAND' && controls.twoHandVelocity > 0.9
      if (
        twoHandsExpanding &&
        previousTwoHandVelocity.current <= 0.9 &&
        shockwaveCooldown.current === 0
      ) {
        let centerX = 0
        let centerZ = 0
        if (controls.trackedHands.length >= 2) {
          centerX =
            (controls.trackedHands[0].position.x +
              controls.trackedHands[1].position.x -
              1) *
            5
          centerZ =
            (controls.trackedHands[0].position.y +
              controls.trackedHands[1].position.y -
              1) *
            4
        }
        physics.triggerShockwave({
          x: centerX,
          y: 0,
          z: centerZ,
          strength: 9,
          speed: 5,
          thickness: 0.8,
        })
        shockwaveCooldown.current = 1.2
      }
      let remaining = simulationDelta
      while (remaining > 0) {
        const step = Math.min(remaining, MAX_PHYSICS_STEP)
        physics.step(step, forceFields.current, controls.expansionDirection)
        remaining -= step
      }
      simulationTime.current += simulationDelta
      positionsChanged ||= simulationDelta > 0
    }
    previousTwoHandVelocity.current = controls.twoHandVelocity
    if (positionsChanged && points.current) {
      const attribute = points.current.geometry.getAttribute('position')
      if (attribute instanceof THREE.BufferAttribute) attribute.needsUpdate = true
    }

    currentMaterial.uniforms.uTime.value = simulationTime.current
    currentMaterial.uniforms.uPixelRatio.value = Math.min(state.gl.getPixelRatio(), 1.75)

    const radius = physics.shockwaveRadius
    if (shockwaveRing.current && shockwaveMaterial.current) {
      shockwaveRing.current.visible = radius !== null
      if (radius !== null) {
        shockwaveRing.current.scale.setScalar(Math.max(radius, 0.001))
        shockwaveMaterial.current.opacity = Math.max(0, 0.72 * (1 - radius / 12))
      }
    }
  })

  return (
    <>
      <Stars
        radius={80}
        depth={48}
        count={1800}
        factor={1.6}
        saturation={0.12}
        fade
        speed={simulation.paused ? 0 : 0.12 * simulation.speed}
      />
      <group ref={group}>
        <points ref={points} geometry={geometry} frustumCulled={false}>
          <shaderMaterial
            ref={material}
            vertexShader={galaxyVertexShader}
            fragmentShader={galaxyFragmentShader}
            uniforms={{
              uTime: { value: 0 },
              uPixelRatio: { value: 1 },
              uInteraction: { value: 0 },
            }}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
        <mesh
          ref={shockwaveRing}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.98, 1, 128]} />
          <meshBasicMaterial
            ref={shockwaveMaterial}
            color="#3de0ff"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    </>
  )
}
