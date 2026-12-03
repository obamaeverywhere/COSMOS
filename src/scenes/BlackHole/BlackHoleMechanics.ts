export const SCHWARZSCHILD_RADIUS_PER_SOLAR_MASS_KM = 2.95325008
export const BLACK_HOLE_HORIZON_RADIUS_RS = 1
export const BLACK_HOLE_PHOTON_SPHERE_RADIUS_RS = 1.5
export const BLACK_HOLE_ISCO_RADIUS_RS = 3

const GRAVITATIONAL_PARAMETER = 0.5
const FIXED_TIMESTEP_SECONDS = 1 / 240
const MODEL_SECONDS_PER_REAL_SECOND = 12
const MAX_REAL_FRAME_DELTA_SECONDS = 0.1
const HORIZON_CUTOFF_RS = 1.015
const TRAJECTORY_CAPACITY = 1_024
const TRAJECTORY_SAMPLE_INTERVAL = 0.12
export const APPROX_LENSING_COEFFICIENT = 0.23
export const APPROX_LENSING_MIN_IMPACT = 0.16
export const APPROX_LENSING_MAX_DISPLACEMENT = 1.1

export const BLACK_HOLE_PARAMETER_LIMITS = {
  massSolar: { min: 1, max: 30 },
  diskBrightness: { min: 0.35, max: 2 },
  diskThickness: { min: 0.05, max: 0.8 },
  diskRotationSpeed: { min: 0.1, max: 3 },
  lensingIntensity: { min: 0, max: 2 },
  particleCount: { min: 2_000, max: 24_000 },
  initialRadiusRs: { min: 3.2, max: 10 },
  velocityFactor: { min: 0.1, max: 1.5 },
  particleMassDisplay: { min: 0.1, max: 10 },
} as const

export type BlackHoleParameters = {
  massSolar: number
  diskBrightness: number
  diskThickness: number
  diskRotationSpeed: number
  lensingIntensity: number
  particleCount: number
  jetsVisible: boolean
  starsVisible: boolean
  trajectoryVisible: boolean
  labelsVisible: boolean
  initialRadiusRs: number
  velocityFactor: number
  particleMassDisplay: number
}

export const DEFAULT_BLACK_HOLE_PARAMETERS: BlackHoleParameters = {
  massSolar: 10,
  diskBrightness: 1,
  diskThickness: 0.32,
  diskRotationSpeed: 1,
  lensingIntensity: 1,
  particleCount: 12_000,
  jetsVisible: true,
  starsVisible: true,
  trajectoryVisible: true,
  labelsVisible: true,
  initialRadiusRs: 6,
  velocityFactor: 1,
  particleMassDisplay: 1,
}

export type BlackHoleRadii = {
  eventHorizonKm: number
  photonSphereKm: number
  iscoKm: number
}

export type TestParticleStatus = 'orbiting' | 'at-horizon-boundary'

export type TestParticleState = {
  position: Float64Array
  velocity: Float64Array
  massDisplay: number
  status: TestParticleStatus
  trajectory: Float32Array
  trajectoryLength: number
}

export function getBlackHoleRadii(massSolar: number): BlackHoleRadii {
  if (!Number.isFinite(massSolar) || massSolar <= 0) {
    throw new RangeError('Black hole mass must be finite and positive.')
  }
  const eventHorizonKm = SCHWARZSCHILD_RADIUS_PER_SOLAR_MASS_KM * massSolar
  return {
    eventHorizonKm,
    photonSphereKm: eventHorizonKm * BLACK_HOLE_PHOTON_SPHERE_RADIUS_RS,
    iscoKm: eventHorizonKm * BLACK_HOLE_ISCO_RADIUS_RS,
  }
}

export function validateBlackHoleParameters(
  parameters: BlackHoleParameters,
): BlackHoleParameters {
  const boundedValues: readonly (keyof typeof BLACK_HOLE_PARAMETER_LIMITS)[] = [
    'massSolar',
    'diskBrightness',
    'diskThickness',
    'diskRotationSpeed',
    'lensingIntensity',
    'particleCount',
    'initialRadiusRs',
    'velocityFactor',
    'particleMassDisplay',
  ]
  for (const key of boundedValues) {
    const value = parameters[key]
    const limits = BLACK_HOLE_PARAMETER_LIMITS[key]
    if (
      !Number.isFinite(value) ||
      value < limits.min ||
      value > limits.max ||
      (key === 'particleCount' && !Number.isInteger(value))
    ) {
      throw new RangeError(
        `Black hole parameter "${key}" must be within [${limits.min}, ${limits.max}].`,
      )
    }
  }
  if (
    typeof parameters.jetsVisible !== 'boolean' ||
    typeof parameters.starsVisible !== 'boolean' ||
    typeof parameters.trajectoryVisible !== 'boolean' ||
    typeof parameters.labelsVisible !== 'boolean'
  ) {
    throw new TypeError('Black hole visibility parameters must be boolean.')
  }
  return parameters
}

export function circularTestParticleSpeed(radiusRs: number) {
  if (
    !Number.isFinite(radiusRs) ||
    radiusRs <= BLACK_HOLE_HORIZON_RADIUS_RS
  ) {
    throw new RangeError('Test particle radius must be outside the horizon.')
  }
  return (
    Math.sqrt(GRAVITATIONAL_PARAMETER * radiusRs) /
    (radiusRs - BLACK_HOLE_HORIZON_RADIUS_RS)
  )
}

export function calculateApproximateLensingDisplacement(
  impactParameter: number,
  intensity: number,
) {
  const intensityLimits = BLACK_HOLE_PARAMETER_LIMITS.lensingIntensity
  if (!Number.isFinite(impactParameter) || impactParameter < 0) {
    throw new RangeError('Lensing impact parameter must be finite and non-negative.')
  }
  if (
    !Number.isFinite(intensity) ||
    intensity < intensityLimits.min ||
    intensity > intensityLimits.max
  ) {
    throw new RangeError(
      `Lensing intensity must be within [${intensityLimits.min}, ${intensityLimits.max}].`,
    )
  }
  return Math.min(
    (intensity * APPROX_LENSING_COEFFICIENT) /
      Math.max(impactParameter, APPROX_LENSING_MIN_IMPACT),
    APPROX_LENSING_MAX_DISPLACEMENT,
  )
}

export class BlackHoleSimulation {
  private accumulator = 0
  private trajectorySampleTime = 0
  private elapsed = 0
  private currentParticle: TestParticleState | null = null

  get elapsedModelTime() {
    return this.elapsed
  }

  get particle() {
    return this.currentParticle
  }

  launch(radiusRs: number, velocityFactor: number, massDisplay: number) {
    if (
      !Number.isFinite(radiusRs) ||
      radiusRs < BLACK_HOLE_PARAMETER_LIMITS.initialRadiusRs.min ||
      radiusRs > BLACK_HOLE_PARAMETER_LIMITS.initialRadiusRs.max
    ) {
      throw new RangeError('Initial particle radius is outside supported bounds.')
    }
    if (
      !Number.isFinite(velocityFactor) ||
      velocityFactor < BLACK_HOLE_PARAMETER_LIMITS.velocityFactor.min ||
      velocityFactor > BLACK_HOLE_PARAMETER_LIMITS.velocityFactor.max
    ) {
      throw new RangeError('Particle velocity factor is outside supported bounds.')
    }
    if (
      !Number.isFinite(massDisplay) ||
      massDisplay < BLACK_HOLE_PARAMETER_LIMITS.particleMassDisplay.min ||
      massDisplay > BLACK_HOLE_PARAMETER_LIMITS.particleMassDisplay.max
    ) {
      throw new RangeError('Particle display mass is outside supported bounds.')
    }

    const velocity = circularTestParticleSpeed(radiusRs) * velocityFactor
    const particle: TestParticleState = {
      position: new Float64Array([radiusRs, 0, 0]),
      velocity: new Float64Array([0, 0, velocity]),
      massDisplay,
      status: 'orbiting',
      trajectory: new Float32Array(TRAJECTORY_CAPACITY * 3),
      trajectoryLength: 0,
    }
    this.currentParticle = particle
    this.accumulator = 0
    this.trajectorySampleTime = 0
    this.recordTrajectory(particle)
    return particle
  }

  advance(deltaSeconds: number, speed: number, paused: boolean) {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError('Frame delta must be finite and non-negative.')
    }
    if (!Number.isFinite(speed) || speed <= 0) {
      throw new RangeError('Simulation speed must be finite and positive.')
    }
    if (paused || deltaSeconds === 0) return 0

    const modelDelta =
      Math.min(deltaSeconds, MAX_REAL_FRAME_DELTA_SECONDS) *
      speed *
      MODEL_SECONDS_PER_REAL_SECOND
    this.elapsed += modelDelta
    if (this.currentParticle?.status === 'orbiting') {
      this.accumulator += modelDelta
    }
    let steps = 0
    while (
      this.accumulator >= FIXED_TIMESTEP_SECONDS &&
      steps < 720 &&
      this.currentParticle?.status === 'orbiting'
    ) {
      this.integrateParticle(this.currentParticle, FIXED_TIMESTEP_SECONDS)
      this.accumulator -= FIXED_TIMESTEP_SECONDS
      this.trajectorySampleTime += FIXED_TIMESTEP_SECONDS
      if (this.trajectorySampleTime >= TRAJECTORY_SAMPLE_INTERVAL) {
        this.recordTrajectory(this.currentParticle)
        this.trajectorySampleTime = 0
      }
      steps += 1
    }
    if (steps === 720) this.accumulator = 0
    return modelDelta
  }

  reset() {
    this.accumulator = 0
    this.trajectorySampleTime = 0
    this.elapsed = 0
    this.currentParticle = null
  }

  private integrateParticle(particle: TestParticleState, delta: number) {
    const [x, y, z] = particle.position
    const radius = Math.hypot(x, y, z)
    if (radius <= HORIZON_CUTOFF_RS) {
      this.markHorizonBoundary(particle, radius)
      return
    }

    const denominator = radius * (radius - BLACK_HOLE_HORIZON_RADIUS_RS) ** 2
    const accelerationScale = -GRAVITATIONAL_PARAMETER / denominator
    const halfDelta = delta * 0.5
    const halfVelocityX = particle.velocity[0] + x * accelerationScale * halfDelta
    const halfVelocityY = particle.velocity[1] + y * accelerationScale * halfDelta
    const halfVelocityZ = particle.velocity[2] + z * accelerationScale * halfDelta
    const nextX = x + halfVelocityX * delta
    const nextY = y + halfVelocityY * delta
    const nextZ = z + halfVelocityZ * delta
    const nextRadius = Math.hypot(nextX, nextY, nextZ)
    if (nextRadius <= HORIZON_CUTOFF_RS) {
      particle.position[0] = nextX
      particle.position[1] = nextY
      particle.position[2] = nextZ
      this.markHorizonBoundary(particle, nextRadius)
      return
    }

    const nextDenominator =
      nextRadius * (nextRadius - BLACK_HOLE_HORIZON_RADIUS_RS) ** 2
    const nextAccelerationScale = -GRAVITATIONAL_PARAMETER / nextDenominator
    particle.position[0] = nextX
    particle.position[1] = nextY
    particle.position[2] = nextZ
    particle.velocity[0] =
      halfVelocityX + nextX * nextAccelerationScale * halfDelta
    particle.velocity[1] =
      halfVelocityY + nextY * nextAccelerationScale * halfDelta
    particle.velocity[2] =
      halfVelocityZ + nextZ * nextAccelerationScale * halfDelta
  }

  private markHorizonBoundary(particle: TestParticleState, radius: number) {
    const safeRadius = Math.max(radius, Number.EPSILON)
    const scale = HORIZON_CUTOFF_RS / safeRadius
    particle.position[0] *= scale
    particle.position[1] *= scale
    particle.position[2] *= scale
    particle.velocity.fill(0)
    particle.status = 'at-horizon-boundary'
    this.recordTrajectory(particle)
  }

  private recordTrajectory(particle: TestParticleState) {
    if (particle.trajectoryLength === TRAJECTORY_CAPACITY) {
      particle.trajectory.copyWithin(0, 3)
      particle.trajectoryLength -= 1
    }
    const offset = particle.trajectoryLength * 3
    particle.trajectory[offset] = particle.position[0]
    particle.trajectory[offset + 1] = particle.position[1]
    particle.trajectory[offset + 2] = particle.position[2]
    particle.trajectoryLength += 1
  }
}
