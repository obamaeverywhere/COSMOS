import * as THREE from 'three'
import type { NebulaGeneration } from './NebulaMechanics'
export { disposeNebulaResources } from './NebulaResourceCleanup'

export type NebulaResources = {
  geometries: THREE.BufferGeometry[]
  materials: THREE.Material[]
  cloudGeometry: THREE.BufferGeometry
  cloudMaterial: THREE.ShaderMaterial
  dustGeometry: THREE.BufferGeometry
  dustMaterial: THREE.PointsMaterial
  starGeometry: THREE.BufferGeometry
  starMaterial: THREE.PointsMaterial
}

const CLOUD_VERTEX_SHADER = `
attribute float aDensity;
attribute float aTemperature;
attribute float aIonization;
attribute float aSize;
uniform float uTime;
uniform float uTurbulence;
uniform float uCloudDensity;
uniform float uTemperatureView;
uniform float uIonizationIntensity;
varying float vDensity;
varying float vTemperature;
varying float vIonization;
void main() {
  vec3 displaced = position;
  float phase = dot(position, vec3(1.7, 2.3, 1.1)) + uTime * 0.23;
  displaced += vec3(
    sin(phase * 1.1),
    cos(phase * 0.8 + 1.4),
    sin(phase * 0.9 + 2.1)
  ) * uTurbulence * 0.045;
  vec4 viewPosition = modelViewMatrix * vec4(displaced, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  gl_PointSize = clamp(aSize * (48.0 / -viewPosition.z) * (0.72 + uCloudDensity * 0.34), 1.0, 13.0);
  vDensity = aDensity * uCloudDensity;
  vTemperature = mix(0.36, aTemperature, uTemperatureView);
  vIonization = aIonization * uIonizationIntensity;
}
`

const CLOUD_FRAGMENT_SHADER = `
varying float vDensity;
varying float vTemperature;
varying float vIonization;
void main() {
  vec2 centered = gl_PointCoord - vec2(0.5);
  float radius = length(centered);
  if (radius > 0.5) discard;
  float softEdge = 1.0 - smoothstep(0.12, 0.5, radius);
  float filament = 0.78 + 0.22 * sin(gl_FragCoord.x * 0.035 + gl_FragCoord.y * 0.027);
  vec3 coldColor = mix(vec3(0.12, 0.18, 0.55), vec3(0.4, 0.19, 0.7), vTemperature);
  vec3 hotColor = mix(vec3(0.96, 0.25, 0.12), vec3(1.0, 0.68, 0.32), vTemperature);
  vec3 color = mix(coldColor, hotColor, smoothstep(0.38, 0.92, vTemperature));
  color = mix(color, vec3(0.13, 0.76, 1.0), clamp(vIonization * 0.72, 0.0, 0.8));
  float alpha = softEdge * clamp(vDensity, 0.0, 1.0) * filament * 0.19;
  gl_FragColor = vec4(color * alpha * 2.2, alpha);
}
`

function createPositionGeometry(positions: Float32Array) {
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(positions, 3)
  position.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  return geometry
}

export function createNebulaResources(
  generation: NebulaGeneration,
  simulatedPositions: Float32Array,
): NebulaResources {
  const cloudGeometry = createPositionGeometry(simulatedPositions)
  cloudGeometry.setAttribute(
    'aDensity',
    new THREE.BufferAttribute(generation.densities, 1),
  )
  cloudGeometry.setAttribute(
    'aTemperature',
    new THREE.BufferAttribute(generation.temperatures, 1),
  )
  cloudGeometry.setAttribute(
    'aIonization',
    new THREE.BufferAttribute(generation.ionization, 1),
  )
  cloudGeometry.setAttribute(
    'aSize',
    new THREE.BufferAttribute(generation.sizes, 1),
  )
  const cloudMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTurbulence: { value: 0.28 },
      uCloudDensity: { value: 0.92 },
      uTemperatureView: { value: 1 },
      uIonizationIntensity: { value: 0.8 },
    },
    vertexShader: CLOUD_VERTEX_SHADER,
    fragmentShader: CLOUD_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const dustGeometry = createPositionGeometry(generation.dustPositions)
  const dustMaterial = new THREE.PointsMaterial({
    color: '#b7a4aa',
    size: 0.035,
    opacity: 0.3,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
  })
  const starGeometry = createPositionGeometry(generation.starPositions)
  const starMaterial = new THREE.PointsMaterial({
    color: '#ffe6c0',
    size: 0.075,
    opacity: 0.9,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
  })
  return {
    geometries: [cloudGeometry, dustGeometry, starGeometry],
    materials: [cloudMaterial, dustMaterial, starMaterial],
    cloudGeometry,
    cloudMaterial,
    dustGeometry,
    dustMaterial,
    starGeometry,
    starMaterial,
  }
}
