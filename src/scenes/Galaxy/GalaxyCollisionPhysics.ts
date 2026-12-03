import {
  generateGalaxyParticles,
  type GalaxyGenerationConfig,
  type GalaxyParticleData,
} from './GalaxyGeneration.js'

export type GalaxyId = 'A' | 'B'

export type CollisionSettings = {
  massA: number
  massB: number
  initialSeparation: number
  relativeVelocity: number
  orbitalAngle: number
}

export type GalaxyCollisionControls = CollisionSettings & {
  particlesVisible: boolean
  trailsVisible: boolean
}

export type GalaxyDefinition = {
  id: GalaxyId
  generation: GalaxyGenerationConfig
  relativeMass: number
  rotationSpeed: number
  initialPosition: { x: number; z: number }
  initialVelocity: { x: number; z: number }
  orientation: { x: number; y: number; z: number }
}

export type CollisionPhysicsOptions = {
  gravitationalStrength: number
  softeningLength: number
  dynamicalFriction: number
  encounterRange: number
  internalRestoringStrength: number
  particleDamping: number
  maximumParticleSpeed: number
  maximumCoreSpeed: number
  fixedTimeStep: number
  maximumSubsteps: number
}

export type GalaxyCollisionBody = {
  id: GalaxyId
  definition: GalaxyDefinition
  generated: GalaxyParticleData
  originalPositions: Float32Array
  velocities: Float32Array
  center: { x: number; z: number }
  velocity: { x: number; z: number }
}

export const DEFAULT_COLLISION_SETTINGS: CollisionSettings = {
  massA: 1.2,
  massB: 0.9,
  initialSeparation: 10,
  relativeVelocity: 0.62,
  orbitalAngle: 14,
}

export const DEFAULT_COLLISION_PHYSICS: CollisionPhysicsOptions = {
  gravitationalStrength: 14,
  softeningLength: 1.1,
  dynamicalFriction: 0.055,
  encounterRange: 15,
  internalRestoringStrength: 0.18,
  particleDamping: 0.018,
  maximumParticleSpeed: 3.2,
  maximumCoreSpeed: 3,
  fixedTimeStep: 1 / 120,
  maximumSubsteps: 12,
}

const GALAXY_A_GENERATION: GalaxyGenerationConfig = {
  seed: 4021,
  particleCount: 7_000,
  armCount: 4,
  coreRadius: 0.82,
  outerRadius: 3.5,
  coreFraction: 0.24,
  coreDistributionExponent: 2.3,
  armDistributionExponent: 0.72,
  spiralTightness: 1.5,
  innerColorThreshold: 0.24,
  appearance: {
    core: '#ffe2bd',
    innerArm: '#ffb56b',
    outerArm: '#ff6b85',
    edge: '#b794f6',
  },
}

const GALAXY_B_GENERATION: GalaxyGenerationConfig = {
  seed: 8173,
  particleCount: 5_000,
  armCount: 3,
  coreRadius: 0.66,
  outerRadius: 2.8,
  coreFraction: 0.2,
  coreDistributionExponent: 2.5,
  armDistributionExponent: 0.78,
  spiralTightness: 1.34,
  innerColorThreshold: 0.24,
  appearance: {
    core: '#d9fcff',
    innerArm: '#3de0ff',
    outerArm: '#3a6bff',
    edge: '#8b5cf6',
  },
}

const EPSILON = 1e-8

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value))
}

function validateSettings(settings: CollisionSettings) {
  if (
    !Number.isFinite(settings.massA) ||
    !Number.isFinite(settings.massB) ||
    !Number.isFinite(settings.initialSeparation) ||
    !Number.isFinite(settings.relativeVelocity) ||
    !Number.isFinite(settings.orbitalAngle) ||
    settings.massA <= 0 ||
    settings.massB <= 0 ||
    settings.initialSeparation <= 0 ||
    settings.relativeVelocity < 0
  ) {
    throw new RangeError('Galaxy collision settings must be finite and positive.')
  }
}

function validatePhysicsOptions(options: CollisionPhysicsOptions) {
  if (
    Object.values(options).some((value) => !Number.isFinite(value)) ||
    options.gravitationalStrength < 0 ||
    options.softeningLength <= 0 ||
    options.dynamicalFriction < 0 ||
    options.encounterRange <= 0 ||
    options.internalRestoringStrength < 0 ||
    options.particleDamping < 0 ||
    options.maximumParticleSpeed <= 0 ||
    options.maximumCoreSpeed <= 0 ||
    options.fixedTimeStep <= 0 ||
    !Number.isInteger(options.maximumSubsteps) ||
    options.maximumSubsteps < 1
  ) {
    throw new RangeError('Galaxy collision physics options are invalid.')
  }
}

export function createGalaxyCollisionDefinitions(
  settings: CollisionSettings = DEFAULT_COLLISION_SETTINGS,
  particleCounts: { A: number; B: number } = {
    A: GALAXY_A_GENERATION.particleCount,
    B: GALAXY_B_GENERATION.particleCount,
  },
): readonly [GalaxyDefinition, GalaxyDefinition] {
  validateSettings(settings)
  const massTotal = settings.massA + settings.massB
  const angle = (settings.orbitalAngle * Math.PI) / 180
  const relativeVelocity = {
    x: -settings.relativeVelocity * Math.cos(angle),
    z: settings.relativeVelocity * Math.sin(angle),
  }
  const generationA = { ...GALAXY_A_GENERATION, particleCount: particleCounts.A }
  const generationB = { ...GALAXY_B_GENERATION, particleCount: particleCounts.B }

  return [
    {
      id: 'A',
      generation: generationA,
      relativeMass: settings.massA,
      rotationSpeed: 0.72,
      initialPosition: {
        x: (-settings.initialSeparation * settings.massB) / massTotal,
        z: 0,
      },
      initialVelocity: {
        x: (-relativeVelocity.x * settings.massB) / massTotal,
        z: (-relativeVelocity.z * settings.massB) / massTotal,
      },
      orientation: { x: 0.08, y: 0.16, z: -0.04 },
    },
    {
      id: 'B',
      generation: generationB,
      relativeMass: settings.massB,
      rotationSpeed: 0.91,
      initialPosition: {
        x: (settings.initialSeparation * settings.massA) / massTotal,
        z: 0,
      },
      initialVelocity: {
        x: (relativeVelocity.x * settings.massA) / massTotal,
        z: (relativeVelocity.z * settings.massA) / massTotal,
      },
      orientation: { x: -0.12, y: Math.PI + 0.24, z: 0.06 },
    },
  ]
}

function validateDefinitionPair(definitions: readonly GalaxyDefinition[]) {
  if (
    definitions.length !== 2 ||
    definitions[0].id !== 'A' ||
    definitions[1].id !== 'B' ||
    definitions.some(
      (definition) =>
        !Number.isFinite(definition.relativeMass) ||
        definition.relativeMass <= 0 ||
        !Number.isFinite(definition.rotationSpeed) ||
        definition.rotationSpeed < 0 ||
        !Object.values(definition.initialPosition).every(Number.isFinite) ||
        !Object.values(definition.initialVelocity).every(Number.isFinite) ||
        !Object.values(definition.orientation).every(Number.isFinite),
    )
  ) {
    throw new RangeError('Collision simulation requires valid A and B definitions.')
  }
}

export class GalaxyCollisionPhysics {
  readonly bodies: [GalaxyCollisionBody, GalaxyCollisionBody]
  readonly options: CollisionPhysicsOptions
  private accumulator = 0
  private gravityPulseRemaining = 0
  private readonly gravityPulseDuration = 1.15
  private readonly maximumFrameDelta = 0.1

  constructor(
    definitions: readonly [GalaxyDefinition, GalaxyDefinition],
    options: Partial<CollisionPhysicsOptions> = {},
  ) {
    validateDefinitionPair(definitions)
    this.options = { ...DEFAULT_COLLISION_PHYSICS, ...options }
    validatePhysicsOptions(this.options)
    const createBody = (definition: GalaxyDefinition): GalaxyCollisionBody => {
      const generated = generateGalaxyParticles(definition.generation)
      const body: GalaxyCollisionBody = {
        id: definition.id,
        definition,
        generated,
        originalPositions: generated.positions.slice(),
        velocities: new Float32Array(generated.positions.length),
        center: { ...definition.initialPosition },
        velocity: { ...definition.initialVelocity },
      }
      this.initializeParticleVelocities(body)
      return body
    }
    this.bodies = [createBody(definitions[0]), createBody(definitions[1])]
  }

  get separation() {
    const [a, b] = this.bodies
    return Math.hypot(b.center.x - a.center.x, b.center.z - a.center.z)
  }

  get encounterStrength() {
    return clamp(1 - this.separation / this.options.encounterRange, 0, 1)
  }

  get mergerProgress() {
    const [a, b] = this.bodies
    const initialSeparation = Math.hypot(
      b.definition.initialPosition.x - a.definition.initialPosition.x,
      b.definition.initialPosition.z - a.definition.initialPosition.z,
    )
    return clamp(1 - this.separation / Math.max(initialSeparation, EPSILON), 0, 1)
  }

  get gravityPulseStrength() {
    return this.gravityPulseRemaining / this.gravityPulseDuration
  }

  step(
    deltaSeconds: number,
    settings: CollisionSettings,
    speed: number,
    paused: boolean,
  ) {
    validateSettings(settings)
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError('Simulation delta must be finite and non-negative.')
    }
    if (!Number.isFinite(speed) || speed <= 0) {
      throw new RangeError('Simulation speed must be finite and positive.')
    }
    if (paused || deltaSeconds === 0) return 0

    this.accumulator += Math.min(deltaSeconds * speed, this.maximumFrameDelta)
    let steps = 0
    while (
      this.accumulator >= this.options.fixedTimeStep &&
      steps < this.options.maximumSubsteps
    ) {
      this.integrate(this.options.fixedTimeStep, settings)
      this.accumulator -= this.options.fixedTimeStep
      steps += 1
    }
    if (steps === this.options.maximumSubsteps) this.accumulator = 0
    return steps
  }

  adjustSeparation(delta: number) {
    if (!Number.isFinite(delta)) {
      throw new RangeError('Separation adjustment must be finite.')
    }
    const [a, b] = this.bodies
    const dx = b.center.x - a.center.x
    const dz = b.center.z - a.center.z
    const rawDistance = Math.hypot(dx, dz)
    const distance = Math.max(rawDistance, EPSILON)
    const targetDistance = clamp(distance + delta, 3.5, 20)
    const movement = (targetDistance - distance) * 0.5
    const directionX = rawDistance <= EPSILON ? 1 : dx / distance
    const directionZ = rawDistance <= EPSILON ? 0 : dz / distance
    a.center.x -= directionX * movement
    a.center.z -= directionZ * movement
    b.center.x += directionX * movement
    b.center.z += directionZ * movement
  }

  moveGalaxy(id: GalaxyId, deltaX: number, deltaZ: number) {
    if (!Number.isFinite(deltaX) || !Number.isFinite(deltaZ)) {
      throw new RangeError('Galaxy movement must be finite.')
    }
    const body = this.bodies[id === 'A' ? 0 : 1]
    body.center.x = clamp(body.center.x + deltaX, -16, 16)
    body.center.z = clamp(body.center.z + deltaZ, -16, 16)
  }

  triggerGravityPulse() {
    this.gravityPulseRemaining = this.gravityPulseDuration
  }

  reset(definitions: readonly [GalaxyDefinition, GalaxyDefinition]) {
    validateDefinitionPair(definitions)
    for (let index = 0; index < this.bodies.length; index += 1) {
      const body = this.bodies[index]
      const definition = definitions[index]
      body.definition = definition
      body.center.x = definition.initialPosition.x
      body.center.z = definition.initialPosition.z
      body.velocity.x = definition.initialVelocity.x
      body.velocity.z = definition.initialVelocity.z
      body.generated.positions.set(body.originalPositions)
      body.velocities.fill(0)
      body.generated.tidalStress.fill(0)
      this.initializeParticleVelocities(body)
    }
    this.accumulator = 0
    this.gravityPulseRemaining = 0
  }

  private integrate(delta: number, settings: CollisionSettings) {
    const [a, b] = this.bodies
    a.definition.relativeMass = settings.massA
    b.definition.relativeMass = settings.massB
    const pulseMultiplier = 1 + this.gravityPulseStrength * 1.2
    const centerAccelerations = this.getCenterAccelerations(
      settings,
      pulseMultiplier,
    )

    for (let index = 0; index < this.bodies.length; index += 1) {
      const body = this.bodies[index]
      const other = this.bodies[1 - index]
      const otherMassGravity =
        this.options.gravitationalStrength *
        pulseMultiplier *
        other.definition.relativeMass
      this.integrateParticles(
        body,
        other,
        otherMassGravity,
        delta,
      )
    }

    for (let index = 0; index < this.bodies.length; index += 1) {
      const body = this.bodies[index]
      const acceleration = centerAccelerations[index]
      body.velocity.x += acceleration.x * delta
      body.velocity.z += acceleration.z * delta
      const speed = Math.hypot(body.velocity.x, body.velocity.z)
      if (speed > this.options.maximumCoreSpeed) {
        const scale = this.options.maximumCoreSpeed / speed
        body.velocity.x *= scale
        body.velocity.z *= scale
      }
      body.center.x += body.velocity.x * delta
      body.center.z += body.velocity.z * delta
    }
    this.gravityPulseRemaining = Math.max(
      0,
      this.gravityPulseRemaining - delta,
    )
  }

  private getCenterAccelerations(
    settings: CollisionSettings,
    gravityMultiplier: number,
  ) {
    const [a, b] = this.bodies
    const dx = b.center.x - a.center.x
    const dz = b.center.z - a.center.z
    const distanceSquared = dx * dx + dz * dz
    const softenedDistance =
      distanceSquared + this.options.softeningLength ** 2
    const inverseCube = 1 / (softenedDistance * Math.sqrt(softenedDistance))
    const relativeVelocityX = b.velocity.x - a.velocity.x
    const relativeVelocityZ = b.velocity.z - a.velocity.z
    const nearEncounter = Math.exp(
      -Math.sqrt(distanceSquared) / this.options.encounterRange,
    )
    const friction =
      this.options.dynamicalFriction *
      nearEncounter *
      (1 + this.gravityPulseStrength * 0.8)
    const totalMass = settings.massA + settings.massB
    const aGravity =
      this.options.gravitationalStrength *
      gravityMultiplier *
      settings.massB *
      inverseCube
    const bGravity =
      this.options.gravitationalStrength *
      gravityMultiplier *
      settings.massA *
      inverseCube

    return [
      {
        x:
          dx * aGravity +
          relativeVelocityX * friction * (settings.massB / totalMass),
        z:
          dz * aGravity +
          relativeVelocityZ * friction * (settings.massB / totalMass),
      },
      {
        x:
          -dx * bGravity -
          relativeVelocityX * friction * (settings.massA / totalMass),
        z:
          -dz * bGravity -
          relativeVelocityZ * friction * (settings.massA / totalMass),
      },
    ] as const
  }

  private integrateParticles(
    body: GalaxyCollisionBody,
    other: GalaxyCollisionBody,
    otherMassGravity: number,
    delta: number,
  ) {
    const positions = body.generated.positions
    const original = body.originalPositions
    const velocities = body.velocities
    const tidalStress = body.generated.tidalStress
    const inverseSoftening = this.options.softeningLength ** 2
    const cos = Math.cos(body.definition.orientation.y)
    const sin = Math.sin(body.definition.orientation.y)
    const damping = Math.exp(-this.options.particleDamping * delta)
    const tidalBlend = 1 - Math.exp(-3.2 * delta)
    const particleCount = positions.length / 3

    for (let particle = 0; particle < particleCount; particle += 1) {
      const offset = particle * 3
      const localX = positions[offset]
      const localY = positions[offset + 1]
      const localZ = positions[offset + 2]
      const worldOffsetX = localX * cos + localZ * sin
      const worldOffsetZ = -localX * sin + localZ * cos
      const worldX = body.center.x + worldOffsetX
      const worldZ = body.center.z + worldOffsetZ
      const toOtherX = other.center.x - worldX
      const toOtherY = -localY
      const toOtherZ = other.center.z - worldZ
      const particleDistanceSquared =
        toOtherX * toOtherX + toOtherY * toOtherY + toOtherZ * toOtherZ
      const softenedParticle =
        particleDistanceSquared + inverseSoftening
      const particleGravity =
        otherMassGravity / (softenedParticle * Math.sqrt(softenedParticle))
      const centerX = other.center.x - body.center.x
      const centerZ = other.center.z - body.center.z
      const centerDistanceSquared = centerX * centerX + centerZ * centerZ
      const softenedCenter = centerDistanceSquared + inverseSoftening
      const centerGravity =
        otherMassGravity / (softenedCenter * Math.sqrt(softenedCenter))
      const tidalWorldX =
        toOtherX * particleGravity - centerX * centerGravity
      const tidalWorldY = toOtherY * particleGravity
      const tidalWorldZ =
        toOtherZ * particleGravity - centerZ * centerGravity
      const tidalLocalX = tidalWorldX * cos - tidalWorldZ * sin
      const tidalLocalZ = tidalWorldX * sin + tidalWorldZ * cos

      const radius = Math.hypot(localX, localZ)
      const originalRadius = Math.hypot(original[offset], original[offset + 2])
      const safeRadius = Math.max(radius, EPSILON)
      const radialError = radius - originalRadius
      let accelerationX =
        (-radialError * this.options.internalRestoringStrength * localX) /
        safeRadius
      let accelerationY =
        (original[offset + 1] - localY) *
        this.options.internalRestoringStrength
      let accelerationZ =
        (-radialError * this.options.internalRestoringStrength * localZ) /
        safeRadius
      accelerationX += tidalLocalX
      accelerationY += tidalWorldY
      accelerationZ += tidalLocalZ

      let velocityX = (velocities[offset] + accelerationX * delta) * damping
      let velocityY = (velocities[offset + 1] + accelerationY * delta) * damping
      let velocityZ = (velocities[offset + 2] + accelerationZ * delta) * damping
      const speed = Math.hypot(velocityX, velocityY, velocityZ)
      if (speed > this.options.maximumParticleSpeed) {
        const scale = this.options.maximumParticleSpeed / speed
        velocityX *= scale
        velocityY *= scale
        velocityZ *= scale
      }
      velocities[offset] = velocityX
      velocities[offset + 1] = velocityY
      velocities[offset + 2] = velocityZ
      positions[offset] = localX + velocityX * delta
      positions[offset + 1] = localY + velocityY * delta
      positions[offset + 2] = localZ + velocityZ * delta

      const displacementRatio =
        Math.abs(radialError) / Math.max(originalRadius, 0.5)
      const targetStress = clamp(displacementRatio, 0, 1.5)
      tidalStress[particle] +=
        (targetStress - tidalStress[particle]) * tidalBlend
    }
  }

  private initializeParticleVelocities(body: GalaxyCollisionBody) {
    const positions = body.originalPositions
    const velocities = body.velocities
    for (let particle = 0; particle < positions.length / 3; particle += 1) {
      const offset = particle * 3
      const x = positions[offset]
      const z = positions[offset + 2]
      const radius = Math.hypot(x, z)
      if (radius <= EPSILON) continue
      const orbitalSpeed =
        body.definition.rotationSpeed *
        Math.sqrt(radius / (radius + 0.5))
      velocities[offset] = (-z / radius) * orbitalSpeed
      velocities[offset + 2] = (x / radius) * orbitalSpeed
    }
  }
}

export const COLLISION_PARTICLE_COUNTS = {
  A: GALAXY_A_GENERATION.particleCount,
  B: GALAXY_B_GENERATION.particleCount,
} as const
