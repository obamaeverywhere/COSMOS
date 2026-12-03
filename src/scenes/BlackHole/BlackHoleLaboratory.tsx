import { useEffect, useMemo, useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCosmosStore } from '../../store/useCosmosStore'
import { useBlackHoleStore } from '../../store/useBlackHoleStore'
import type { EnvironmentSceneProps } from '../../universe/catalog'
import type { BlackHoleFeatureId } from '../../universe/blackHoleData'
import {
  APPROX_LENSING_COEFFICIENT,
  APPROX_LENSING_MAX_DISPLACEMENT,
  APPROX_LENSING_MIN_IMPACT,
  BlackHoleSimulation,
  calculateApproximateLensingDisplacement,
} from './BlackHoleMechanics'
import { disposeBlackHoleResources } from './BlackHoleResources'

const DISK_VERTEX_SHADER = `
attribute float aRadius;
attribute float aAngle;
attribute float aHeight;
attribute float aTemperature;
attribute float aSeed;
uniform float uTime;
uniform float uRotationSpeed;
uniform float uThickness;
varying float vTemperature;
varying float vSeed;
void main() {
  float angularSpeed = uRotationSpeed * pow(3.0 / aRadius, 1.5);
  float angle = aAngle + uTime * angularSpeed;
  float turbulence = sin(angle * 2.0 - uTime * 1.7 + aSeed * 6.28318);
  vec3 transformed = vec3(
    aRadius * cos(angle),
    aHeight * uThickness + turbulence * 0.035 * uThickness,
    aRadius * sin(angle)
  );
  vec4 viewPosition = modelViewMatrix * vec4(transformed, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  gl_PointSize = clamp((2.2 + aSeed * 2.6) * (18.0 / -viewPosition.z), 1.0, 8.0);
  vTemperature = aTemperature;
  vSeed = aSeed;
}
`

const DISK_FRAGMENT_SHADER = `
uniform float uBrightness;
varying float vTemperature;
varying float vSeed;
void main() {
  vec2 centered = gl_PointCoord - vec2(0.5);
  float radius = length(centered);
  if (radius > 0.5) discard;
  float edge = 1.0 - smoothstep(0.12, 0.5, radius);
  vec3 innerColor = vec3(0.73, 0.9, 1.0);
  vec3 outerColor = vec3(1.0, 0.27, 0.055);
  vec3 color = mix(innerColor, outerColor, smoothstep(0.04, 0.92, vTemperature));
  float turbulence = 0.82 + 0.18 * sin(vSeed * 93.0 + vTemperature * 24.0);
  float alpha = edge * uBrightness * turbulence;
  gl_FragColor = vec4(color * alpha, alpha);
}
`

const STAR_VERTEX_SHADER = `
attribute float aBrightness;
uniform float uLensing;
varying float vBrightness;
void main() {
  vec3 bent = position;
  float impact = length(position.xy);
  if (impact > 0.0001) {
    float displacement = min(
      uLensing * ${APPROX_LENSING_COEFFICIENT} / max(impact, ${APPROX_LENSING_MIN_IMPACT}),
      ${APPROX_LENSING_MAX_DISPLACEMENT}
    );
    bent.xy += normalize(position.xy) * displacement;
  }
  vec4 viewPosition = modelViewMatrix * vec4(bent, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  gl_PointSize = clamp(aBrightness * (28.0 / -viewPosition.z), 1.0, 4.0);
  vBrightness = aBrightness;
}
`

const STAR_FRAGMENT_SHADER = `
varying float vBrightness;
void main() {
  vec2 centered = gl_PointCoord - vec2(0.5);
  float distanceToCenter = length(centered);
  if (distanceToCenter > 0.5) discard;
  float alpha = (1.0 - smoothstep(0.12, 0.5, distanceToCenter)) * vBrightness;
  gl_FragColor = vec4(vec3(0.68, 0.82, 1.0) * alpha, alpha);
}
`

const JET_VERTEX_SHADER = `
varying float vHeight;
void main() {
  vHeight = abs(position.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const JET_FRAGMENT_SHADER = `
uniform float uTime;
uniform float uBrightness;
varying float vHeight;
void main() {
  float envelope = 1.0 - smoothstep(0.0, 2.5, vHeight);
  float pulse = 0.82 + 0.18 * sin(uTime * 1.4 - vHeight * 1.6);
  float alpha = envelope * pulse * 0.28 * uBrightness;
  gl_FragColor = vec4(vec3(0.16, 0.64, 1.0) * alpha, alpha);
}
`

type BlackHoleResources = {
  geometries: THREE.BufferGeometry[]
  materials: THREE.Material[]
  diskGeometry: THREE.BufferGeometry
  diskMaterial: THREE.ShaderMaterial
  starGeometry: THREE.BufferGeometry
  starMaterial: THREE.ShaderMaterial
  horizonGeometry: THREE.SphereGeometry
  horizonMaterial: THREE.MeshBasicMaterial
  photonSphereGeometry: THREE.TorusGeometry
  photonSphereMaterial: THREE.MeshBasicMaterial
  iscoGeometry: THREE.TorusGeometry
  iscoMaterial: THREE.MeshBasicMaterial
  lensGeometry: THREE.TorusGeometry
  lensMaterial: THREE.MeshBasicMaterial
  jetGeometry: THREE.ConeGeometry
  jetMaterial: THREE.ShaderMaterial
  trajectoryGeometry: THREE.BufferGeometry
  trajectoryMaterial: THREE.LineBasicMaterial
  trajectoryLine: THREE.Line
  particleGeometry: THREE.SphereGeometry
  particleMaterial: THREE.MeshBasicMaterial
}

function randomGenerator(seed: number) {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
}

function createDiskGeometry(count: number) {
  const geometry = new THREE.BufferGeometry()
  const positions = new Float32Array(count * 3)
  const radii = new Float32Array(count)
  const angles = new Float32Array(count)
  const heights = new Float32Array(count)
  const temperatures = new Float32Array(count)
  const seeds = new Float32Array(count)
  const random = randomGenerator(0x5ca1ab1e)
  const innerRadius = 3
  const outerRadius = 14
  for (let index = 0; index < count; index += 1) {
    const radius = Math.sqrt(
      innerRadius ** 2 + random() * (outerRadius ** 2 - innerRadius ** 2),
    )
    const angle = random() * Math.PI * 2 + 0.26 * Math.log(radius / innerRadius)
    const offset = index * 3
    radii[index] = radius
    angles[index] = angle
    heights[index] = (random() - 0.5) * 2
    temperatures[index] = (radius - innerRadius) / (outerRadius - innerRadius)
    seeds[index] = random()
    positions[offset] = radius * Math.cos(angle)
    positions[offset + 1] = heights[index]
    positions[offset + 2] = radius * Math.sin(angle)
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1))
  geometry.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1))
  geometry.setAttribute('aHeight', new THREE.BufferAttribute(heights, 1))
  geometry.setAttribute(
    'aTemperature',
    new THREE.BufferAttribute(temperatures, 1),
  )
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
  geometry.setDrawRange(0, count)
  return geometry
}

function createStarGeometry() {
  const count = 1_800
  const positions = new Float32Array(count * 3)
  const brightness = new Float32Array(count)
  const random = randomGenerator(0x7a25b1e)
  for (let index = 0; index < count; index += 1) {
    const offset = index * 3
    positions[offset] = (random() - 0.5) * 34
    positions[offset + 1] = (random() - 0.5) * 25
    positions[offset + 2] = -12 - random() * 4
    brightness[index] = 0.45 + random() * 1.35
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1))
  return geometry
}

function createBlackHoleResources(particleCount: number): BlackHoleResources {
  const diskGeometry = createDiskGeometry(particleCount)
  const diskMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uRotationSpeed: { value: 1 },
      uThickness: { value: 0.32 },
      uBrightness: { value: 1 },
    },
    vertexShader: DISK_VERTEX_SHADER,
    fragmentShader: DISK_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const starGeometry = createStarGeometry()
  const starMaterial = new THREE.ShaderMaterial({
    uniforms: { uLensing: { value: 1 } },
    vertexShader: STAR_VERTEX_SHADER,
    fragmentShader: STAR_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const horizonGeometry = new THREE.SphereGeometry(1, 48, 36)
  const horizonMaterial = new THREE.MeshBasicMaterial({ color: '#010208' })
  const photonSphereGeometry = new THREE.TorusGeometry(1.5, 0.018, 6, 128)
  const photonSphereMaterial = new THREE.MeshBasicMaterial({
    color: '#a9bdff',
    transparent: true,
    opacity: 0.48,
  })
  const iscoGeometry = new THREE.TorusGeometry(3, 0.018, 6, 144)
  const iscoMaterial = new THREE.MeshBasicMaterial({
    color: '#ffcb8b',
    transparent: true,
    opacity: 0.54,
  })
  const lensGeometry = new THREE.TorusGeometry(2.25, 0.09, 8, 144)
  const lensMaterial = new THREE.MeshBasicMaterial({
    color: '#8b5cf6',
    transparent: true,
    opacity: 0.1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const jetGeometry = new THREE.ConeGeometry(0.3, 5, 24, 12, true)
  const jetMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBrightness: { value: 1 },
    },
    vertexShader: JET_VERTEX_SHADER,
    fragmentShader: JET_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const trajectoryGeometry = new THREE.BufferGeometry()
  trajectoryGeometry.setDrawRange(0, 0)
  const trajectoryMaterial = new THREE.LineBasicMaterial({
    color: '#3de0ff',
    transparent: true,
    opacity: 0.68,
  })
  const trajectoryLine = new THREE.Line(
    trajectoryGeometry,
    trajectoryMaterial,
  )
  const particleGeometry = new THREE.SphereGeometry(0.14, 16, 12)
  const particleMaterial = new THREE.MeshBasicMaterial({ color: '#e6f1ff' })
  const geometries = [
    diskGeometry,
    starGeometry,
    horizonGeometry,
    photonSphereGeometry,
    iscoGeometry,
    lensGeometry,
    jetGeometry,
    trajectoryGeometry,
    particleGeometry,
  ]
  const materials = [
    diskMaterial,
    starMaterial,
    horizonMaterial,
    photonSphereMaterial,
    iscoMaterial,
    lensMaterial,
    jetMaterial,
    trajectoryMaterial,
    particleMaterial,
  ]
  return {
    geometries,
    materials,
    diskGeometry,
    diskMaterial,
    starGeometry,
    starMaterial,
    horizonGeometry,
    horizonMaterial,
    photonSphereGeometry,
    photonSphereMaterial,
    iscoGeometry,
    iscoMaterial,
    lensGeometry,
    lensMaterial,
    jetGeometry,
    jetMaterial,
    trajectoryGeometry,
    trajectoryMaterial,
    trajectoryLine,
    particleGeometry,
    particleMaterial,
  }
}

export function BlackHoleLaboratory({
  environmentId,
  configuration,
  simulation: simulationControls,
}: EnvironmentSceneProps) {
  if (environmentId !== 'black-hole-laboratory') {
    throw new TypeError(
      'BlackHoleLaboratory can only render in its registered environment.',
    )
  }
  if (configuration.environmentId !== 'black-hole-laboratory') {
    throw new TypeError(
      'Black Hole Laboratory requires its own environment configuration.',
    )
  }

  const systemRoot = useRef<THREE.Group>(null)
  const particleMarker = useRef<THREE.Mesh>(null)
  const simulation = useMemo(() => new BlackHoleSimulation(), [])
  const lastLaunchVersion = useRef(
    useBlackHoleStore.getState().particleLaunchVersion,
  )
  const lastResetVersion = useRef(useBlackHoleStore.getState().resetVersion)
  const emissionScale = useRef(1)
  const particleCount = useBlackHoleStore((state) => state.particleCount)
  const resources = useMemo(
    () => createBlackHoleResources(particleCount),
    [particleCount],
  )
  const resourcesRef = useRef(resources)

  useEffect(() => {
    resourcesRef.current = resources
    const activeParticle = simulation.particle
    if (activeParticle) {
      resourcesRef.current.trajectoryGeometry.setAttribute(
        'position',
        new THREE.BufferAttribute(activeParticle.trajectory, 3),
      )
    }
    return () =>
      disposeBlackHoleResources([
        ...resourcesRef.current.geometries,
        ...resourcesRef.current.materials,
      ])
  }, [resources, simulation])

  useFrame((_, delta) => {
    const activeResources = resourcesRef.current
    const view = useCosmosStore.getState()
    const settings = useBlackHoleStore.getState()
    if (settings.resetVersion !== lastResetVersion.current) {
      simulation.reset()
      activeResources.trajectoryGeometry.deleteAttribute('position')
      lastResetVersion.current = settings.resetVersion
      lastLaunchVersion.current = settings.particleLaunchVersion
    } else if (settings.particleLaunchVersion !== lastLaunchVersion.current) {
      const particle = simulation.launch(
        settings.initialRadiusRs,
        settings.velocityFactor,
        settings.particleMassDisplay,
      )
      lastLaunchVersion.current = settings.particleLaunchVersion
      activeResources.trajectoryGeometry.setAttribute(
        'position',
        new THREE.BufferAttribute(particle.trajectory, 3),
      )
    }

    simulation.advance(delta, simulationControls.speed, simulationControls.paused)
    emissionScale.current = THREE.MathUtils.clamp(
      emissionScale.current +
        view.expansionDirection * delta * 0.42,
      0.55,
      1.55,
    )

    const root = systemRoot.current
    if (root) {
      root.rotation.x = THREE.MathUtils.damp(
        root.rotation.x,
        view.rotationX,
        6,
        delta,
      )
      root.rotation.y = THREE.MathUtils.damp(
        root.rotation.y,
        view.rotationY,
        6,
        delta,
      )
      const targetScale =
        (0.18 + settings.massSolar * 0.012) * view.scale
      root.scale.setScalar(
        THREE.MathUtils.damp(root.scale.x, targetScale, 5, delta),
      )
    }

    const time = simulation.elapsedModelTime
    activeResources.diskMaterial.uniforms.uTime.value = time
    activeResources.diskMaterial.uniforms.uRotationSpeed.value =
      settings.diskRotationSpeed
    activeResources.diskMaterial.uniforms.uThickness.value = settings.diskThickness
    activeResources.diskMaterial.uniforms.uBrightness.value =
      settings.diskBrightness * emissionScale.current
    activeResources.starMaterial.uniforms.uLensing.value =
      settings.lensingIntensity
    activeResources.jetMaterial.uniforms.uTime.value = time
    activeResources.jetMaterial.uniforms.uBrightness.value =
      settings.diskBrightness * emissionScale.current
    activeResources.lensMaterial.opacity =
      calculateApproximateLensingDisplacement(2.25, settings.lensingIntensity) *
      0.45

    const particle = simulation.particle
    if (particle) {
      const attribute =
        activeResources.trajectoryGeometry.getAttribute('position')
      if (attribute instanceof THREE.BufferAttribute) attribute.needsUpdate = true
      activeResources.trajectoryGeometry.setDrawRange(
        0,
        Math.max(0, particle.trajectoryLength),
      )
      if (particleMarker.current) {
        particleMarker.current.position.set(
          particle.position[0],
          particle.position[1],
          particle.position[2],
        )
        particleMarker.current.visible = true
      }
    } else {
      activeResources.trajectoryGeometry.setDrawRange(0, 0)
      if (particleMarker.current) particleMarker.current.visible = false
    }
  })

  const selectFeature = (feature: BlackHoleFeatureId) => {
    useBlackHoleStore.getState().selectFeature(feature)
  }
  const labelsVisible = useBlackHoleStore((state) => state.labelsVisible)
  const starsVisible = useBlackHoleStore((state) => state.starsVisible)
  const jetsVisible = useBlackHoleStore((state) => state.jetsVisible)
  const trajectoryVisible = useBlackHoleStore(
    (state) => state.trajectoryVisible,
  )

  return (
    <>
      <color attach="background" args={['#05060f']} />
      <ambientLight intensity={0.16} />
      <group ref={systemRoot}>
        <points
          dispose={null}
          geometry={resources.starGeometry}
          material={resources.starMaterial}
          visible={starsVisible}
          onClick={(event) => {
            event.stopPropagation()
            selectFeature('lensing')
          }}
        />
        <points
          dispose={null}
          geometry={resources.diskGeometry}
          material={resources.diskMaterial}
          onClick={(event) => {
            event.stopPropagation()
            selectFeature('accretion-disk')
          }}
        />
        <mesh
          dispose={null}
          geometry={resources.lensGeometry}
          material={resources.lensMaterial}
          rotation={[Math.PI / 2, 0, 0]}
          onClick={(event) => {
            event.stopPropagation()
            selectFeature('lensing')
          }}
        />
        <mesh
          dispose={null}
          geometry={resources.photonSphereGeometry}
          material={resources.photonSphereMaterial}
          rotation={[Math.PI / 2, 0, 0]}
          onClick={(event) => {
            event.stopPropagation()
            selectFeature('photon-sphere')
          }}
        />
        <mesh
          dispose={null}
          geometry={resources.iscoGeometry}
          material={resources.iscoMaterial}
          rotation={[Math.PI / 2, 0, 0]}
          onClick={(event) => {
            event.stopPropagation()
            selectFeature('isco')
          }}
        />
        <mesh
          dispose={null}
          geometry={resources.horizonGeometry}
          material={resources.horizonMaterial}
          onClick={(event) => {
            event.stopPropagation()
            selectFeature('event-horizon')
          }}
        />
        <mesh
          dispose={null}
          geometry={resources.jetGeometry}
          material={resources.jetMaterial}
          position={[0, 3.8, 0]}
          visible={jetsVisible}
          onClick={(event) => {
            event.stopPropagation()
            selectFeature('relativistic-jets')
          }}
        />
        <mesh
          dispose={null}
          geometry={resources.jetGeometry}
          material={resources.jetMaterial}
          position={[0, -3.8, 0]}
          rotation={[Math.PI, 0, 0]}
          visible={jetsVisible}
          onClick={(event) => {
            event.stopPropagation()
            selectFeature('relativistic-jets')
          }}
        />
        <primitive
          object={resources.trajectoryLine}
          visible={trajectoryVisible}
          dispose={null}
        />
        <mesh
          ref={particleMarker}
          dispose={null}
          geometry={resources.particleGeometry}
          material={resources.particleMaterial}
          visible={false}
        />
        {labelsVisible && (
          <>
            <Html center distanceFactor={13} position={[0, 1.28, 0]}>
              <button
                className="black-hole__world-label"
                onClick={() => selectFeature('event-horizon')}
                type="button"
              >
                EVENT HORIZON · 1 Rs
              </button>
            </Html>
            <Html center distanceFactor={13} position={[0, 2.0, 0]}>
              <button
                className="black-hole__world-label"
                onClick={() => selectFeature('photon-sphere')}
                type="button"
              >
                PHOTON SPHERE · 1.5 Rs
              </button>
            </Html>
            <Html center distanceFactor={13} position={[0, 0.18, 8.4]}>
              <button
                className="black-hole__world-label"
                onClick={() => selectFeature('accretion-disk')}
                type="button"
              >
                ACCRETION DISK · INNER EDGE 3 Rs
              </button>
            </Html>
            <Html center distanceFactor={13} position={[0, 5.2, 0]}>
              <button
                className="black-hole__world-label"
                onClick={() => selectFeature('relativistic-jets')}
                type="button"
              >
                ILLUSTRATIVE JETS
              </button>
            </Html>
          </>
        )}
        {simulation.particle && labelsVisible && (
          <Html
            center
            distanceFactor={13}
            position={[
              simulation.particle.position[0],
              simulation.particle.position[1] + 0.3,
              simulation.particle.position[2],
            ]}
          >
            <span className="black-hole__world-label">
              {simulation.particle.status === 'orbiting'
                ? `TEST PARTICLE · ${simulation.particle.massDisplay.toFixed(1)}×`
                : 'HORIZON BOUNDARY'}
            </span>
          </Html>
        )}
      </group>
    </>
  )
}
