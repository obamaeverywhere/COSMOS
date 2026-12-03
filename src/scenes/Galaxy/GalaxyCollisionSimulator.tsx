import { useEffect, useMemo, useRef } from 'react'
import { Html, Stars } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCosmosStore } from '../../store/useCosmosStore'
import { useGalaxyCollisionStore } from '../../store/useGalaxyCollisionStore'
import type {
  EnvironmentConfiguration,
  EnvironmentSceneProps,
} from '../../universe/catalog'
import {
  createGalaxyCollisionDefinitions,
  GalaxyCollisionPhysics,
  type CollisionSettings,
  type GalaxyCollisionBody,
  type GalaxyId,
} from './GalaxyCollisionPhysics'
import { disposeCollisionResources } from './GalaxyCollisionResources'
import { galaxyFragmentShader, galaxyVertexShader } from './GalaxyShaders'

const TRAIL_CAPACITY = 100
const TRAIL_SAMPLE_INTERVAL = 0.055
const SCENE_SCALE = 0.67

type TrailBuffer = {
  geometry: THREE.BufferGeometry
  positions: Float32Array
  length: number
  lastSample: number
}

function getCollisionConfiguration(configuration: EnvironmentConfiguration) {
  if (configuration.environmentId !== 'galaxy-collision-simulator') {
    throw new TypeError(
      'The Galaxy Collision Simulator requires its own environment configuration.',
    )
  }
  if (
    !Number.isInteger(configuration.particleCountA) ||
    !Number.isInteger(configuration.particleCountB) ||
    configuration.particleCountA < 1 ||
    configuration.particleCountB < 1 ||
    configuration.particleCountA > 20_000 ||
    configuration.particleCountB > 20_000
  ) {
    throw new RangeError('Collision galaxy particle counts are outside safe bounds.')
  }
  return configuration
}

function readCollisionSettings(): CollisionSettings {
  const state = useGalaxyCollisionStore.getState()
  return {
    massA: state.massA,
    massB: state.massB,
    initialSeparation: state.initialSeparation,
    relativeVelocity: state.relativeVelocity,
    orbitalAngle: state.orbitalAngle,
  }
}

function createGalaxyGeometry(body: GalaxyCollisionBody) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(body.generated.positions, 3),
  )
  geometry.setAttribute('aColor', new THREE.BufferAttribute(body.generated.colors, 3))
  geometry.setAttribute('aSize', new THREE.BufferAttribute(body.generated.sizes, 1))
  geometry.setAttribute(
    'aTidal',
    new THREE.BufferAttribute(body.generated.tidalStress, 1),
  )
  return geometry
}

function createTrailBuffer(): TrailBuffer {
  const geometry = new THREE.BufferGeometry()
  const positions = new Float32Array(TRAIL_CAPACITY * 3)
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setDrawRange(0, 0)
  return { geometry, positions, length: 0, lastSample: -Infinity }
}

function clearTrail(trail: TrailBuffer) {
  trail.length = 0
  trail.lastSample = -Infinity
  trail.geometry.setDrawRange(0, 0)
}

function sampleTrail(
  trail: TrailBuffer,
  center: { x: number; z: number },
  time: number,
) {
  if (time - trail.lastSample < TRAIL_SAMPLE_INTERVAL) return
  if (trail.length < TRAIL_CAPACITY) {
    trail.length += 1
  } else {
    trail.positions.copyWithin(0, 3)
  }
  const offset = (trail.length - 1) * 3
  trail.positions[offset] = center.x
  trail.positions[offset + 1] = 0.025
  trail.positions[offset + 2] = center.z
  const attribute = trail.geometry.getAttribute('position')
  if (attribute instanceof THREE.BufferAttribute) attribute.needsUpdate = true
  trail.geometry.setDrawRange(0, trail.length)
  trail.lastSample = time
}

export function GalaxyCollisionSimulator({
  environmentId,
  configuration,
  simulation: simulationControls,
}: EnvironmentSceneProps) {
  if (environmentId !== 'galaxy-collision-simulator') {
    throw new TypeError(
      'GalaxyCollisionSimulator can only render in its registered environment.',
    )
  }
  const collisionConfiguration = getCollisionConfiguration(configuration)
  const collisionSimulation = useMemo(
    () =>
      new GalaxyCollisionPhysics(
        createGalaxyCollisionDefinitions(readCollisionSettings(), {
          A: collisionConfiguration.particleCountA,
          B: collisionConfiguration.particleCountB,
        }),
      ),
    [collisionConfiguration.particleCountA, collisionConfiguration.particleCountB],
  )
  const [bodyA, bodyB] = collisionSimulation.bodies
  const geometryA = useMemo(() => createGalaxyGeometry(bodyA), [bodyA])
  const geometryB = useMemo(() => createGalaxyGeometry(bodyB), [bodyB])
  const trailA = useMemo(() => createTrailBuffer(), [])
  const trailB = useMemo(() => createTrailBuffer(), [])
  const trailLineA = useMemo(() => {
    const material = new THREE.LineBasicMaterial({
      color: '#ff9d73',
      depthWrite: false,
      opacity: 0.3,
      transparent: true,
    })
    const line = new THREE.Line(trailA.geometry, material)
    line.frustumCulled = false
    return line
  }, [trailA])
  const trailLineB = useMemo(() => {
    const material = new THREE.LineBasicMaterial({
      color: '#56dfff',
      depthWrite: false,
      opacity: 0.3,
      transparent: true,
    })
    const line = new THREE.Line(trailB.geometry, material)
    line.frustumCulled = false
    return line
  }, [trailB])

  const root = useRef<THREE.Group>(null)
  const galaxyA = useRef<THREE.Group>(null)
  const galaxyB = useRef<THREE.Group>(null)
  const pointsA = useRef<THREE.Points>(null)
  const pointsB = useRef<THREE.Points>(null)
  const materialA = useRef<THREE.ShaderMaterial>(null)
  const materialB = useRef<THREE.ShaderMaterial>(null)
  const haloA = useRef<THREE.Mesh>(null)
  const haloB = useRef<THREE.Mesh>(null)
  const selectionRingA = useRef<THREE.Mesh>(null)
  const selectionRingB = useRef<THREE.Mesh>(null)
  const orbitTrailA = useRef<THREE.Line>(null)
  const orbitTrailB = useRef<THREE.Line>(null)
  const progressLabel = useRef<HTMLSpanElement>(null)
  const lastInitialConditionsVersion = useRef(
    useGalaxyCollisionStore.getState().initialConditionsVersion,
  )
  const lastMoveVersion = useRef(useGalaxyCollisionStore.getState().moveVersion)
  const lastSeparationVersion = useRef(
    useGalaxyCollisionStore.getState().separationVersion,
  )
  const lastSeparationAdjustment = useRef(
    useGalaxyCollisionStore.getState().separationAdjustment,
  )
  const lastGravityPulseVersion = useRef(
    useGalaxyCollisionStore.getState().gravityPulseVersion,
  )
  const lastResetVersion = useRef(simulationControls.resetVersion)
  const simulationTime = useRef(0)
  const lastProgressUpdate = useRef(0)

  useEffect(
    () => () => {
      disposeCollisionResources([geometryA, geometryB])
    },
    [geometryA, geometryB],
  )

  useEffect(
    () => () =>
      disposeCollisionResources([
        trailA.geometry,
        trailB.geometry,
        trailLineA.material,
        trailLineB.material,
      ]),
    [trailA, trailB, trailLineA, trailLineB],
  )

  useFrame((state, delta) => {
    const input = useCosmosStore.getState()
    const collision = useGalaxyCollisionStore.getState()
    const resetRequested =
      collision.initialConditionsVersion !==
        lastInitialConditionsVersion.current ||
      simulationControls.resetVersion !== lastResetVersion.current

    let positionsChanged = false
    if (resetRequested) {
      collisionSimulation.reset(
        createGalaxyCollisionDefinitions(readCollisionSettings(), {
          A: collisionConfiguration.particleCountA,
          B: collisionConfiguration.particleCountB,
        }),
      )
      clearTrail(trailA)
      clearTrail(trailB)
      simulationTime.current = 0
      lastProgressUpdate.current = 0
      positionsChanged = true
      lastInitialConditionsVersion.current =
        collision.initialConditionsVersion
      lastResetVersion.current = simulationControls.resetVersion
      lastMoveVersion.current = collision.moveVersion
      lastSeparationVersion.current = collision.separationVersion
      lastSeparationAdjustment.current = collision.separationAdjustment
      lastGravityPulseVersion.current = collision.gravityPulseVersion
    } else {
      if (collision.moveVersion !== lastMoveVersion.current) {
        const command = collision.moveCommand
        if (command) {
          collisionSimulation.moveGalaxy(
            command.galaxy,
            command.deltaX,
            command.deltaZ,
          )
        }
        lastMoveVersion.current = collision.moveVersion
      }
      if (collision.separationVersion !== lastSeparationVersion.current) {
        collisionSimulation.adjustSeparation(
          collision.separationAdjustment - lastSeparationAdjustment.current,
        )
        lastSeparationVersion.current = collision.separationVersion
        lastSeparationAdjustment.current = collision.separationAdjustment
      }
      if (collision.gravityPulseVersion !== lastGravityPulseVersion.current) {
        collisionSimulation.triggerGravityPulse()
        lastGravityPulseVersion.current = collision.gravityPulseVersion
      }
    }

    const steps = collisionSimulation.step(
      delta,
      readCollisionSettings(),
      simulationControls.speed,
      simulationControls.paused,
    )
    positionsChanged ||= steps > 0
    if (steps > 0) {
      simulationTime.current +=
        steps * collisionSimulation.options.fixedTimeStep
    }

    const currentRoot = root.current
    if (currentRoot) {
      currentRoot.rotation.x = THREE.MathUtils.damp(
        currentRoot.rotation.x,
        input.rotationX,
        6,
        delta,
      )
      currentRoot.rotation.y = THREE.MathUtils.damp(
        currentRoot.rotation.y,
        input.rotationY,
        6,
        delta,
      )
      const targetScale = SCENE_SCALE * input.scale
      currentRoot.scale.setScalar(
        THREE.MathUtils.damp(currentRoot.scale.x, targetScale, 6, delta),
      )
    }

    const interaction = Math.max(
      collisionSimulation.encounterStrength,
      collisionSimulation.gravityPulseStrength * 0.75,
    )
    const bodies = [
      {
        body: bodyA,
        group: galaxyA.current,
        points: pointsA.current,
        material: materialA.current,
        halo: haloA.current,
        ring: selectionRingA.current,
        trail: trailA,
        line: orbitTrailA.current,
        selected: collision.selectedGalaxy === 'A',
      },
      {
        body: bodyB,
        group: galaxyB.current,
        points: pointsB.current,
        material: materialB.current,
        halo: haloB.current,
        ring: selectionRingB.current,
        trail: trailB,
        line: orbitTrailB.current,
        selected: collision.selectedGalaxy === 'B',
      },
    ] as const

    for (const entry of bodies) {
      const { body, group, points, material, halo, ring, line, trail } = entry
      if (group) {
        group.position.set(body.center.x, 0, body.center.z)
        group.rotation.set(
          body.definition.orientation.x,
          body.definition.orientation.y,
          body.definition.orientation.z,
        )
      }
      if (points) points.visible = collision.particlesVisible
      if (ring) ring.visible = entry.selected
      if (material) {
        material.uniforms.uTime.value = simulationTime.current
        material.uniforms.uPixelRatio.value = Math.min(
          state.gl.getPixelRatio(),
          1.75,
        )
        material.uniforms.uInteraction.value = interaction
      }
      if (halo) {
        halo.position.set(body.center.x, 0, body.center.z)
        halo.scale.setScalar(0.35 + interaction * 0.18)
        const haloMaterial = halo.material
        if (haloMaterial instanceof THREE.MeshBasicMaterial) {
          haloMaterial.opacity = 0.16 + interaction * 0.18
        }
      }
      if (line) line.visible = collision.trailsVisible
      if (positionsChanged && points) {
        for (const name of ['position', 'aTidal']) {
          const attribute = points.geometry.getAttribute(name)
          if (attribute instanceof THREE.BufferAttribute) {
            attribute.needsUpdate = true
          }
        }
      }
      if (steps > 0 && collision.trailsVisible) {
        sampleTrail(trail, body.center, simulationTime.current)
      }
    }

    if (
      progressLabel.current &&
      simulationTime.current - lastProgressUpdate.current >= 0.12
    ) {
      const progress = Math.round(collisionSimulation.mergerProgress * 100)
      progressLabel.current.textContent = `CORE APPROACH ${progress}%`
      lastProgressUpdate.current = simulationTime.current
    }
  })

  const handleSelect = (galaxy: GalaxyId) => (event: {
    stopPropagation: () => void
  }) => {
    event.stopPropagation()
    useGalaxyCollisionStore.getState().selectGalaxy(galaxy)
  }

  return (
    <>
      <color attach="background" args={['#05060f']} />
      <ambientLight intensity={0.12} />
      <Stars
        radius={80}
        depth={48}
        count={1_200}
        factor={1.5}
        saturation={0.1}
        fade
        speed={simulationControls.paused ? 0 : 0.08 * simulationControls.speed}
      />
      <group ref={root}>
        <primitive object={trailLineA} ref={orbitTrailA} />
        <primitive object={trailLineB} ref={orbitTrailB} />
        <group ref={galaxyA}>
          <points
            ref={pointsA}
            geometry={geometryA}
            frustumCulled={false}
            onClick={handleSelect('A')}
          >
            <shaderMaterial
              ref={materialA}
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
          <mesh onClick={handleSelect('A')}>
            <sphereGeometry args={[bodyA.definition.generation.outerRadius, 12, 8]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
          <mesh
            ref={selectionRingA}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
          >
            <ringGeometry
              args={[
                bodyA.definition.generation.outerRadius + 0.12,
                bodyA.definition.generation.outerRadius + 0.16,
                96,
              ]}
            />
            <meshBasicMaterial
              color="#ffb56b"
              depthWrite={false}
              opacity={0.72}
              transparent
            />
          </mesh>
        </group>
        <group ref={galaxyB}>
          <points
            ref={pointsB}
            geometry={geometryB}
            frustumCulled={false}
            onClick={handleSelect('B')}
          >
            <shaderMaterial
              ref={materialB}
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
          <mesh onClick={handleSelect('B')}>
            <sphereGeometry args={[bodyB.definition.generation.outerRadius, 12, 8]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
          <mesh
            ref={selectionRingB}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}
          >
            <ringGeometry
              args={[
                bodyB.definition.generation.outerRadius + 0.12,
                bodyB.definition.generation.outerRadius + 0.16,
                96,
              ]}
            />
            <meshBasicMaterial
              color="#3de0ff"
              depthWrite={false}
              opacity={0.72}
              transparent
            />
          </mesh>
        </group>
        <mesh ref={haloA}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial
            color="#ffb56b"
            depthWrite={false}
            opacity={0.16}
            transparent
          />
        </mesh>
        <mesh ref={haloB}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial
            color="#3de0ff"
            depthWrite={false}
            opacity={0.16}
            transparent
          />
        </mesh>
        <Html center position={[0, -4.1, 0]} zIndexRange={[0, 0]}>
          <span className="collision-progress" ref={progressLabel}>
            CORE APPROACH 00%
          </span>
        </Html>
      </group>
    </>
  )
}
