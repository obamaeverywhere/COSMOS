export const NEBULA_PARAMETER_LIMITS = {
  density: { min: 0.25, max: 1.6 },
  turbulence: { min: 0, max: 1 },
  ionizationIntensity: { min: 0, max: 1.5 },
  particleCount: { min: 2_000, max: 24_000 },
  cloudScale: { min: 0.6, max: 1.6 },
  seed: { min: 0, max: 4_294_967_295 },
} as const

export type NebulaParameters = {
  density: number
  turbulence: number
  temperatureVisualization: boolean
  ionizationIntensity: number
  particleCount: number
  cloudScale: number
  showEmbeddedStars: boolean
  showDust: boolean
  seed: number
}

export const DEFAULT_NEBULA_PARAMETERS: NebulaParameters = {
  density: 0.92,
  turbulence: 0.28,
  temperatureVisualization: true,
  ionizationIntensity: 0.8,
  particleCount: 12_000,
  cloudScale: 1,
  showEmbeddedStars: true,
  showDust: true,
  seed: 202611,
}

export type NebulaGeneration = {
  positions: Float32Array
  densities: Float32Array
  temperatures: Float32Array
  ionization: Float32Array
  sizes: Float32Array
  dustPositions: Float32Array
  starPositions: Float32Array
}

export type NebulaSimulationSettings = Pick<
  NebulaParameters,
  'density' | 'turbulence'
>

const FRAME_DELTA_LIMIT = 0.1
const FIXED_STEP = 1 / 60
const MAX_STEPS_PER_ADVANCE = 12
const COLLAPSE_STAGE_SECONDS = 8
const COLLAPSE_SCALES = [1, 0.84, 0.58, 0.34] as const

const CLOUD_CLUSTERS = [
  { x: -1.35, y: 0.12, z: 0.55, sx: 0.92, sy: 0.68, sz: 0.82 },
  { x: 0.15, y: 0.72, z: -0.75, sx: 0.78, sy: 0.62, sz: 0.74 },
  { x: 1.2, y: -0.25, z: 0.52, sx: 0.86, sy: 0.7, sz: 0.78 },
  { x: 0.15, y: -0.8, z: 0.1, sx: 0.72, sy: 0.58, sz: 0.82 },
] as const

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

function gaussian(random: () => number) {
  const first = Math.max(random(), 1e-8)
  return Math.sqrt(-2 * Math.log(first)) * Math.cos(random() * Math.PI * 2)
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

export function validateNebulaParameters(
  parameters: NebulaParameters,
): NebulaParameters {
  const numericKeys = [
    'density',
    'turbulence',
    'ionizationIntensity',
    'particleCount',
    'cloudScale',
    'seed',
  ] as const
  for (const key of numericKeys) {
    const value = parameters[key]
    const limits = NEBULA_PARAMETER_LIMITS[key]
    if (
      !Number.isFinite(value) ||
      value < limits.min ||
      value > limits.max ||
      ((key === 'particleCount' || key === 'seed') && !Number.isInteger(value))
    ) {
      throw new RangeError(
        `Nebula parameter "${key}" must be within [${limits.min}, ${limits.max}].`,
      )
    }
  }
  if (
    typeof parameters.temperatureVisualization !== 'boolean' ||
    typeof parameters.showEmbeddedStars !== 'boolean' ||
    typeof parameters.showDust !== 'boolean'
  ) {
    throw new TypeError('Nebula visibility parameters must be boolean.')
  }
  return parameters
}

export function generateNebula(seed: number, particleCount: number) {
  if (
    !Number.isInteger(seed) ||
    seed < NEBULA_PARAMETER_LIMITS.seed.min ||
    seed > NEBULA_PARAMETER_LIMITS.seed.max
  ) {
    throw new RangeError('Nebula seed must be an unsigned 32-bit integer.')
  }
  if (
    !Number.isInteger(particleCount) ||
    particleCount < NEBULA_PARAMETER_LIMITS.particleCount.min ||
    particleCount > NEBULA_PARAMETER_LIMITS.particleCount.max
  ) {
    throw new RangeError('Nebula particle count is outside supported bounds.')
  }

  const random = randomGenerator(seed)
  const positions = new Float32Array(particleCount * 3)
  const densities = new Float32Array(particleCount)
  const temperatures = new Float32Array(particleCount)
  const ionization = new Float32Array(particleCount)
  const sizes = new Float32Array(particleCount)
  const clusterCount = Math.floor(particleCount * 0.56)
  const filamentEnd = Math.floor(particleCount * 0.83)
  const filamentCount = 5

  for (let index = 0; index < particleCount; index += 1) {
    const offset = index * 3
    let x: number
    let y: number
    let z: number
    let density: number

    if (index < clusterCount) {
      const cluster = CLOUD_CLUSTERS[Math.floor(random() * CLOUD_CLUSTERS.length)]
      const spread = 0.72 + random() * 0.52
      x = cluster.x + gaussian(random) * cluster.sx * spread
      y = cluster.y + gaussian(random) * cluster.sy * spread
      z = cluster.z + gaussian(random) * cluster.sz * spread
      density = clamp(0.64 + random() * 0.34 - spread * 0.12, 0.12, 1)
    } else if (index < filamentEnd) {
      const arm = Math.floor(random() * filamentCount)
      const along = random() * 2 - 1
      const angle = arm * (Math.PI * 2 / filamentCount) + along * 1.9
      const radius = 0.55 + Math.abs(along) * 2.45
      const lateral = gaussian(random) * (0.08 + random() * 0.1)
      const vertical = gaussian(random) * 0.18
      x = Math.cos(angle) * radius - Math.sin(angle) * lateral
      y = Math.sin(along * 2.4 + arm) * 0.52 + vertical
      z = Math.sin(angle) * radius + Math.cos(angle) * lateral
      density = clamp(0.3 + random() * 0.45, 0.12, 0.9)
    } else {
      const angle = random() * Math.PI * 2
      const radius = Math.sqrt(random()) * 4.2
      x = Math.cos(angle) * radius + gaussian(random) * 0.22
      y = gaussian(random) * 1.5
      z = Math.sin(angle) * radius + gaussian(random) * 0.22
      density = clamp(0.08 + random() * 0.36, 0.05, 0.6)
    }

    positions[offset] = x
    positions[offset + 1] = y
    positions[offset + 2] = z
    densities[index] = density
    const hotRegion = Math.max(0, 1 - Math.hypot(x - 0.15, y, z + 0.75) / 3.2)
    ionization[index] = clamp(
      0.08 + hotRegion * 0.72 + random() * 0.2,
      0,
      1,
    )
    temperatures[index] = clamp(
      0.12 + ionization[index] * 0.68 + random() * 0.2,
      0,
      1,
    )
    sizes[index] = 0.5 + density * 1.45 + random() * 0.5
  }

  const dustCount = Math.max(700, Math.floor(particleCount * 0.22))
  const dustPositions = new Float32Array(dustCount * 3)
  for (let index = 0; index < dustCount; index += 1) {
    const source = Math.floor(random() * particleCount) * 3
    const offset = index * 3
    dustPositions[offset] = positions[source] + gaussian(random) * 0.09
    dustPositions[offset + 1] = positions[source + 1] + gaussian(random) * 0.07
    dustPositions[offset + 2] = positions[source + 2] + gaussian(random) * 0.09
  }

  const starCount = Math.max(48, Math.floor(particleCount / 80))
  const starPositions = new Float32Array(starCount * 3)
  for (let index = 0; index < starCount; index += 1) {
    const cluster = CLOUD_CLUSTERS[Math.floor(random() * CLOUD_CLUSTERS.length)]
    const offset = index * 3
    starPositions[offset] = cluster.x + gaussian(random) * cluster.sx * 0.48
    starPositions[offset + 1] = cluster.y + gaussian(random) * cluster.sy * 0.48
    starPositions[offset + 2] = cluster.z + gaussian(random) * cluster.sz * 0.48
  }

  return {
    positions,
    densities,
    temperatures,
    ionization,
    sizes,
    dustPositions,
    starPositions,
  } satisfies NebulaGeneration
}

export class NebulaSimulation {
  readonly positions: Float32Array
  readonly velocities: Float32Array
  private readonly originalPositions: Float32Array
  private elapsed = 0
  private accumulator = 0
  private stageElapsed = 0
  private stage: 0 | 1 | 2 | 3 = 0
  private expansionAmount = 0

  constructor(generation: NebulaGeneration) {
    if (generation.positions.length === 0 || generation.positions.length % 3) {
      throw new RangeError('Nebula positions must contain xyz triples.')
    }
    this.originalPositions = generation.positions.slice()
    this.positions = generation.positions.slice()
    this.velocities = new Float32Array(generation.positions.length)
  }

  get elapsedSeconds() {
    return this.elapsed
  }

  get collapseStage() {
    return this.stage
  }

  startCollapse() {
    this.reset()
    this.setCollapseStage(1)
  }

  setCollapseStage(stage: 0 | 1 | 2 | 3) {
    if (!Number.isInteger(stage) || stage < 0 || stage >= COLLAPSE_SCALES.length) {
      throw new RangeError('Nebula collapse stage must be between zero and three.')
    }
    this.stage = stage
    this.stageElapsed = 0
    this.accumulator = 0
    this.velocities.fill(0)
    const scale = COLLAPSE_SCALES[stage]
    for (let offset = 0; offset < this.positions.length; offset += 1) {
      this.positions[offset] = this.originalPositions[offset] * scale
    }
  }

  advance(
    deltaSeconds: number,
    speed: number,
    paused: boolean,
    settings: NebulaSimulationSettings,
    expansionDirection: -1 | 0 | 1,
  ) {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError('Nebula frame delta must be finite and non-negative.')
    }
    if (!Number.isFinite(speed) || speed <= 0) {
      throw new RangeError('Nebula simulation speed must be finite and positive.')
    }
    if (
      !Number.isFinite(settings.density) ||
      settings.density < NEBULA_PARAMETER_LIMITS.density.min ||
      settings.density > NEBULA_PARAMETER_LIMITS.density.max ||
      !Number.isFinite(settings.turbulence) ||
      settings.turbulence < NEBULA_PARAMETER_LIMITS.turbulence.min ||
      settings.turbulence > NEBULA_PARAMETER_LIMITS.turbulence.max
    ) {
      throw new RangeError('Nebula simulation settings are outside supported bounds.')
    }
    if (paused || deltaSeconds === 0) return this.stage

    this.accumulator += Math.min(deltaSeconds, FRAME_DELTA_LIMIT) * speed
    let steps = 0
    while (this.accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_ADVANCE) {
      this.step(FIXED_STEP, settings, expansionDirection)
      this.accumulator -= FIXED_STEP
      steps += 1
    }
    if (steps === MAX_STEPS_PER_ADVANCE) this.accumulator = 0
    return this.stage
  }

  reset() {
    this.positions.set(this.originalPositions)
    this.velocities.fill(0)
    this.elapsed = 0
    this.accumulator = 0
    this.stageElapsed = 0
    this.stage = 0
    this.expansionAmount = 0
  }

  private step(
    delta: number,
    settings: NebulaSimulationSettings,
    expansionDirection: -1 | 0 | 1,
  ) {
    this.elapsed += delta
    if (this.stage > 0) {
      this.stageElapsed += delta
      if (
        this.stageElapsed >= COLLAPSE_STAGE_SECONDS &&
        this.stage < COLLAPSE_SCALES.length - 1
      ) {
        this.stage = (this.stage + 1) as 1 | 2 | 3
        this.stageElapsed = 0
      }
    }

    const expansionTarget = expansionDirection * 0.58
    this.expansionAmount +=
      (expansionTarget - this.expansionAmount) *
      (1 - Math.exp(-1.8 * delta))
    const collapseScale = COLLAPSE_SCALES[this.stage]
    const targetScale = collapseScale * (1 + this.expansionAmount)
    const restoringStrength = 0.55 + settings.density * 0.72
    const damping = Math.exp(-1.15 * delta)

    for (let index = 0; index < this.positions.length / 3; index += 1) {
      const offset = index * 3
      const x = this.positions[offset]
      const y = this.positions[offset + 1]
      const z = this.positions[offset + 2]
      const targetX = this.originalPositions[offset] * targetScale
      const targetY = this.originalPositions[offset + 1] * targetScale
      const targetZ = this.originalPositions[offset + 2] * targetScale
      const phase = index * 0.017 + this.elapsed * (0.7 + index % 7 * 0.035)
      const turbulence = settings.turbulence * 0.12
      const radiusSquared = x * x + y * y + z * z
      const gravityStrength = 0.18 * this.stage * settings.density
      const gravityScale =
        gravityStrength / (radiusSquared + 0.45 ** 2) ** 1.5
      const accelerationX =
        (targetX - x) * restoringStrength -
        x * gravityScale +
        Math.sin(phase) * turbulence
      const accelerationY =
        (targetY - y) * restoringStrength +
        -y * gravityScale +
        Math.sin(phase * 1.31 + 1.7) * turbulence * 0.8
      const accelerationZ =
        (targetZ - z) * restoringStrength -
        z * gravityScale +
        Math.cos(phase * 0.87) * turbulence
      const velocityX = (this.velocities[offset] + accelerationX * delta) * damping
      const velocityY =
        (this.velocities[offset + 1] + accelerationY * delta) * damping
      const velocityZ =
        (this.velocities[offset + 2] + accelerationZ * delta) * damping
      this.velocities[offset] = velocityX
      this.velocities[offset + 1] = velocityY
      this.velocities[offset + 2] = velocityZ
      this.positions[offset] = x + velocityX * delta
      this.positions[offset + 1] = y + velocityY * delta
      this.positions[offset + 2] = z + velocityZ * delta
    }
  }
}
