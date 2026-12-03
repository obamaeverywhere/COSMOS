import { useEffect, useMemo, useRef } from 'react'
import { Html, Stars } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCosmosStore } from '../../store/useCosmosStore'
import { useSolarSystemStore } from '../../store/useSolarSystemStore'
import type { EnvironmentConfiguration, EnvironmentSceneProps } from '../../universe/catalog'
import {
  ASTRONOMICAL_OBJECTS,
  type AstronomicalObjectMetadata,
} from '../../universe/catalog'
import {
  SOLAR_SYSTEM_OBJECTS,
  SOLAR_SYSTEM_PLANETS,
  SOLAR_SYSTEM_SUN,
  type SolarSystemBodyId,
} from '../../universe/solarSystemData'
import {
  calculateOrbitalPosition,
  createOrbitPath,
  SolarSystemClock,
  toVisualPosition,
} from './SolarSystemMechanics'
import { disposeSolarSystemResources } from './SolarSystemResources'

const INITIAL_SYSTEM_SCALE = 0.72
const MIN_EXPANSION_SCALE = 0.65
const MAX_EXPANSION_SCALE = 1.65
const ORBIT_SEGMENTS = 256

type BodyGroupMap = Map<SolarSystemBodyId, THREE.Group>
type BodyMeshMap = Map<SolarSystemBodyId, THREE.Mesh>
type BodyMaterial = THREE.MeshBasicMaterial | THREE.MeshStandardMaterial

const PLANET_DATA = SOLAR_SYSTEM_PLANETS.map((planet) => ({
  definition: planet,
  metadata: SOLAR_SYSTEM_OBJECTS[planet.objectId],
  orbitalPeriodDays: requiredMeasurement(
    ASTRONOMICAL_OBJECTS[planet.objectId],
    'Sidereal orbital period',
  ),
  rotationPeriodDays: requiredMeasurement(
    ASTRONOMICAL_OBJECTS[planet.objectId],
    'Sidereal rotation period',
  ),
}))

function requiredMeasurement(
  object: AstronomicalObjectMetadata,
  label: string,
) {
  const measurement = object.measurements?.find((item) => item.label === label)
  if (!measurement) {
    throw new TypeError(`${object.name} is missing the "${label}" measurement.`)
  }
  return measurement.value
}

function getSolarConfiguration(configuration: EnvironmentConfiguration) {
  if (configuration.environmentId !== 'solar-system-explorer') {
    throw new TypeError(
      'SolarSystemScene requires the Solar System Explorer configuration.',
    )
  }
  return configuration
}

function linearToSrgb(value: number) {
  const clamped = THREE.MathUtils.clamp(value, 0, 1)
  return clamped <= 0.0031308
    ? clamped * 12.92
    : 1.055 * clamped ** (1 / 2.4) - 0.055
}

function createPlanetTexture(
  bodyId: SolarSystemBodyId,
  color: string,
) {
  const width = 128
  const height = 64
  const data = new Uint8Array(width * height * 4)
  const base = new THREE.Color(color)
  const ocean = new THREE.Color('#155a9d')
  const land = new THREE.Color('#5b8754')
  const bandFrequency =
    bodyId === 'jupiter' ? 16 : bodyId === 'saturn' ? 9 : 5

  for (let y = 0; y < height; y += 1) {
    const latitude = y / (height - 1)
    const latitudePhase = latitude * Math.PI * 2
    for (let x = 0; x < width; x += 1) {
      const longitude = x / width
      const longitudePhase = longitude * Math.PI * 2
      const turbulence =
        Math.sin(longitudePhase * 3 + Math.sin(latitudePhase * 2)) * 0.12 +
        Math.sin(longitudePhase * 7 - latitudePhase * 3) * 0.06
      const bands = Math.sin(latitudePhase * bandFrequency + turbulence)
      const detail =
        Math.sin(longitudePhase * 17 + latitudePhase * 23) *
        Math.cos(longitudePhase * 11 - latitudePhase * 13)
      let red = base.r
      let green = base.g
      let blue = base.b
      let brightness = 0.78 + bands * 0.12 + detail * 0.055

      if (bodyId === 'earth') {
        const continents =
          Math.sin(longitudePhase * 3 + Math.sin(latitudePhase * 2)) * 0.53 +
          Math.cos(latitudePhase * 5 + longitudePhase) * 0.31 +
          Math.sin(longitudePhase * 9 - latitudePhase * 2) * 0.2
        const surface = continents > 0.48 ? land : ocean
        red = surface.r
        green = surface.g
        blue = surface.b
        brightness = 0.78 + detail * 0.08
        if (Math.abs(latitude - 0.5) > 0.46) {
          red = 0.78
          green = 0.84
          blue = 0.91
        }
      } else if (bodyId === 'mercury') {
        const craterField =
          Math.sin(longitudePhase * 21 + latitudePhase * 7) *
          Math.cos(longitudePhase * 13 - latitudePhase * 19)
        brightness += craterField > 0.68 ? -0.22 : 0
      } else if (bodyId === 'mars' && Math.abs(latitude - 0.5) > 0.46) {
        red = 0.84
        green = 0.78
        blue = 0.68
      }

      const offset = (y * width + x) * 4
      data[offset] = Math.round(linearToSrgb(red * brightness) * 255)
      data[offset + 1] = Math.round(linearToSrgb(green * brightness) * 255)
      data[offset + 2] = Math.round(linearToSrgb(blue * brightness) * 255)
      data[offset + 3] = 255
    }
  }

  const texture = new THREE.DataTexture(
    data,
    width,
    height,
    THREE.RGBAFormat,
  )
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

function createPlanetMaterial(bodyId: SolarSystemBodyId, color: string) {
  return new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: createPlanetTexture(bodyId, color),
    roughness: 0.78,
    metalness: 0.02,
  })
}

function getBodyMaterial(
  materials: Map<SolarSystemBodyId, BodyMaterial>,
  bodyId: SolarSystemBodyId,
) {
  const material = materials.get(bodyId)
  if (!material) throw new TypeError(`Missing material for Solar System body "${bodyId}".`)
  return material
}

function createOrbitLine(
  bodyId: SolarSystemBodyId,
  color: string,
  positions: Float32Array,
) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const material = new THREE.LineBasicMaterial({
    color,
    depthWrite: false,
    opacity: 0.31,
    transparent: true,
  })
  const line = new THREE.Line(geometry, material)
  line.name = `${bodyId}-orbit`
  line.frustumCulled = false
  return line
}

export function SolarSystemScene({
  environmentId,
  configuration,
  simulation,
}: EnvironmentSceneProps) {
  if (environmentId !== 'solar-system-explorer') {
    throw new TypeError(
      'SolarSystemScene can only render in its registered environment.',
    )
  }
  getSolarConfiguration(configuration)

  const cameraOffset = useRef<THREE.Group>(null)
  const systemRoot = useRef<THREE.Group>(null)
  const bodyGroups = useRef<BodyGroupMap>(new Map())
  const bodyMeshes = useRef<BodyMeshMap>(new Map())
  const focusOffset = useRef(new THREE.Vector3())
  const focusTarget = useRef(new THREE.Vector3())
  const orbitalPosition = useRef({ x: 0, y: 0, z: 0 })
  const visualPosition = useRef({ x: 0, y: 0, z: 0 })
  const expansionScale = useRef(1)
  const focusedBody = useRef<SolarSystemBodyId | null>(null)
  const lastFocusVersion = useRef(
    useSolarSystemStore.getState().focusVersion,
  )
  const lastResetVersion = useRef(simulation.resetVersion)
  const clock = useMemo(() => new SolarSystemClock(), [])
  const showLabels = useSolarSystemStore((state) => state.showLabels)
  const showOrbits = useSolarSystemStore((state) => state.showOrbits)
  const visibleBodies = useSolarSystemStore((state) => state.visibleBodies)

  const sphereGeometry = useMemo(
    () => new THREE.SphereGeometry(1, 32, 24),
    [],
  )
  const materials = useMemo(() => {
    const result = new Map<SolarSystemBodyId, BodyMaterial>()
    result.set('sun', new THREE.MeshBasicMaterial({ color: SOLAR_SYSTEM_SUN.color }))
    for (const planet of SOLAR_SYSTEM_PLANETS) {
      result.set(
        planet.id,
        createPlanetMaterial(planet.id, planet.color),
      )
    }
    return result
  }, [])
  const orbitLines = useMemo(
    () =>
      PLANET_DATA.map(({ definition, orbitalPeriodDays }) => ({
        bodyId: definition.id,
        line: createOrbitLine(
          definition.id,
          definition.color,
          createOrbitPath(
            definition.elements,
            orbitalPeriodDays,
            ORBIT_SEGMENTS,
          ),
        ),
      })),
    [],
  )

  useEffect(
    () => () => {
      disposeSolarSystemResources(
        sphereGeometry,
        materials.values(),
        orbitLines.map(({ line }) => line),
      )
    },
    [materials, orbitLines, sphereGeometry],
  )

  useFrame((_, delta) => {
    const controls = useCosmosStore.getState()
    const solar = useSolarSystemStore.getState()
    if (simulation.resetVersion !== lastResetVersion.current) {
      clock.reset()
      expansionScale.current = 1
      focusOffset.current.set(0, 0, 0)
      focusedBody.current = null
      lastResetVersion.current = simulation.resetVersion
    }
    if (solar.focusVersion !== lastFocusVersion.current) {
      focusedBody.current = solar.selectedBody
      lastFocusVersion.current = solar.focusVersion
    }

    clock.advance(delta, simulation.speed, simulation.paused)
    expansionScale.current = THREE.MathUtils.clamp(
      expansionScale.current +
        controls.expansionDirection * delta * 0.35,
      MIN_EXPANSION_SCALE,
      MAX_EXPANSION_SCALE,
    )

    const currentSystem = systemRoot.current
    if (!currentSystem) return
    currentSystem.rotation.x = THREE.MathUtils.damp(
      currentSystem.rotation.x,
      controls.rotationX,
      6,
      delta,
    )
    currentSystem.rotation.y = THREE.MathUtils.damp(
      currentSystem.rotation.y,
      controls.rotationY,
      6,
      delta,
    )
    const targetScale =
      INITIAL_SYSTEM_SCALE * controls.scale * expansionScale.current
    currentSystem.scale.setScalar(
      THREE.MathUtils.damp(currentSystem.scale.x, targetScale, 6, delta),
    )

    const days = clock.daysSinceJ2000
    const sunGroup = bodyGroups.current.get('sun')
    if (sunGroup) sunGroup.visible = solar.visibleBodies.sun
    for (const { definition, rotationPeriodDays } of PLANET_DATA) {
      calculateOrbitalPosition(
        definition.elements,
        days,
        orbitalPosition.current,
      )
      toVisualPosition(orbitalPosition.current, visualPosition.current)
      const group = bodyGroups.current.get(definition.id)
      if (group) {
        group.position.set(
          visualPosition.current.x,
          visualPosition.current.y,
          visualPosition.current.z,
        )
        group.visible = solar.visibleBodies[definition.id]
      }
      const mesh = bodyMeshes.current.get(definition.id)
      if (mesh) {
        mesh.rotation.y =
          (2 * Math.PI * days) / rotationPeriodDays
      }
    }

    const selectedPosition =
      focusedBody.current === 'sun'
        ? null
        : PLANET_DATA.find(
            ({ definition }) => definition.id === focusedBody.current,
          )
    if (focusedBody.current === 'sun') {
      focusTarget.current.set(0, 0, 0)
    } else if (selectedPosition) {
      calculateOrbitalPosition(
        selectedPosition.definition.elements,
        days,
        orbitalPosition.current,
      )
      toVisualPosition(orbitalPosition.current, visualPosition.current)
      focusTarget.current
        .set(
          visualPosition.current.x,
          visualPosition.current.y,
          visualPosition.current.z,
        )
        .applyEuler(currentSystem.rotation)
        .multiplyScalar(currentSystem.scale.x)
        .negate()
    } else {
      focusTarget.current.set(0, 0, 0)
    }
    focusOffset.current.lerp(
      focusTarget.current,
      1 - Math.exp(-5 * delta),
    )
    cameraOffset.current?.position.copy(focusOffset.current)

  })

  const selectBody = (bodyId: SolarSystemBodyId) => (event: {
    stopPropagation: () => void
  }) => {
    event.stopPropagation()
    useSolarSystemStore.getState().selectBody(bodyId)
  }

  return (
    <>
      <color attach="background" args={['#05060f']} />
      <ambientLight intensity={0.28} />
      <Stars
        count={1_500}
        depth={55}
        fade
        factor={1.35}
        radius={90}
        saturation={0.1}
        speed={simulation.paused ? 0 : 0.05 * simulation.speed}
      />
      <group ref={cameraOffset}>
        <group ref={systemRoot}>
          {orbitLines.map(({ bodyId, line }) => (
            <primitive
              dispose={null}
              key={bodyId}
              object={line}
              visible={showOrbits && visibleBodies[bodyId]}
            />
          ))}
          <pointLight
            color="#ffca7a"
            decay={2}
            distance={30}
            intensity={95}
            position={[0, 0, 0]}
          />
          <group
            ref={(group) => {
              if (group) bodyGroups.current.set('sun', group)
              else bodyGroups.current.delete('sun')
            }}
          >
            <mesh
              dispose={null}
              geometry={sphereGeometry}
              onClick={selectBody('sun')}
              scale={SOLAR_SYSTEM_SUN.visualRadius}
            >
              <primitive object={getBodyMaterial(materials, 'sun')} attach="material" />
            </mesh>
            <mesh
              dispose={null}
              geometry={sphereGeometry}
              raycast={() => null}
              scale={SOLAR_SYSTEM_SUN.visualRadius * 1.55}
            >
              <meshBasicMaterial
                blending={THREE.AdditiveBlending}
                color="#ff9d45"
                depthWrite={false}
                opacity={0.1}
                transparent
              />
            </mesh>
            {showLabels && (
              <Html center distanceFactor={10} position={[0, 0.95, 0]}>
                <span className="solar-system__world-label">Sun</span>
              </Html>
            )}
          </group>

          {PLANET_DATA.map(({ definition, metadata }) => {
            const bodyId = definition.id
            const bodyRadius = definition.visualRadius
            return (
              <group
                key={bodyId}
                ref={(group) => {
                  if (group) bodyGroups.current.set(bodyId, group)
                  else bodyGroups.current.delete(bodyId)
                }}
                rotation={[0, 0, (definition.axialTiltDeg * Math.PI) / 180]}
              >
                <mesh
                  dispose={null}
                  geometry={sphereGeometry}
                  onClick={selectBody(bodyId)}
                  ref={(mesh) => {
                    if (mesh) bodyMeshes.current.set(bodyId, mesh)
                    else bodyMeshes.current.delete(bodyId)
                  }}
                  scale={bodyRadius}
                >
                  <primitive
                    object={getBodyMaterial(materials, bodyId)}
                    attach="material"
                  />
                </mesh>
                {bodyId === 'earth' && (
                  <mesh
                    dispose={null}
                    geometry={sphereGeometry}
                    raycast={() => null}
                    scale={bodyRadius * 1.09}
                  >
                    <meshBasicMaterial
                      blending={THREE.AdditiveBlending}
                      color="#5ebdff"
                      depthWrite={false}
                      opacity={0.12}
                      side={THREE.BackSide}
                      transparent
                    />
                  </mesh>
                )}
                {bodyId === 'saturn' && (
                  <mesh
                    onClick={selectBody(bodyId)}
                    rotation={[Math.PI / 2, 0, 0]}
                  >
                    <ringGeometry args={[bodyRadius * 1.35, bodyRadius * 2.15, 96]} />
                    <meshBasicMaterial
                      color="#d7c396"
                      depthWrite={false}
                      opacity={0.68}
                      side={THREE.DoubleSide}
                      transparent
                    />
                  </mesh>
                )}
                {showLabels && (
                  <Html
                    center
                    distanceFactor={10}
                    position={[0, bodyRadius + 0.13, 0]}
                  >
                    <span className="solar-system__world-label">
                      {metadata.name}
                    </span>
                  </Html>
                )}
              </group>
            )
          })}
        </group>
      </group>
    </>
  )
}

