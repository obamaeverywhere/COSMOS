export type ForceFieldMode = 'attract' | 'repel' | 'gravity'

export type ParticleForceField = {
  active: boolean
  mode: ForceFieldMode
  x: number
  y: number
  z: number
  radius: number
  strength: number
  swirl: number
}

export type Shockwave = {
  x: number
  y: number
  z: number
  strength: number
  speed: number
  thickness: number
}

export type ParticlePhysicsOptions = {
  orbitalSpeed: number
  restorationStrength: number
  gravityStrength: number
  expansionAmplitude: number
  expansionDamping: number
  damping: number
  maxSpeed: number
  softening: number
}

const DEFAULT_OPTIONS: ParticlePhysicsOptions = {
  orbitalSpeed: 0.16,
  restorationStrength: 1.8,
  gravityStrength: 0.025,
  expansionAmplitude: 0.32,
  expansionDamping: 2.8,
  damping: 1.8,
  maxSpeed: 4.5,
  softening: 0.32,
}

const MAX_DELTA_SECONDS = 1 / 30

export class ParticlePhysics {
  readonly positions: Float32Array
  readonly originalPositions: Float32Array
  readonly velocities: Float32Array

  private readonly angularSpeeds: Float32Array
  private readonly radii: Float32Array
  private readonly masses: Float32Array
  private readonly options: ParticlePhysicsOptions
  private expansionAmount = 0
  private shockwave: Shockwave | null = null
  private shockwaveAge = 0

  constructor(
    positions: Float32Array,
    options: Partial<ParticlePhysicsOptions> = {},
  ) {
    if (positions.length === 0 || positions.length % 3 !== 0) {
      throw new RangeError('Particle positions must contain xyz triples.')
    }

    this.positions = positions
    this.originalPositions = positions.slice()
    this.velocities = new Float32Array(positions.length)
    this.angularSpeeds = new Float32Array(positions.length / 3)
    this.radii = new Float32Array(positions.length / 3)
    this.masses = new Float32Array(positions.length / 3)
    this.options = { ...DEFAULT_OPTIONS, ...options }
    if (
      Object.values(this.options).some((value) => !Number.isFinite(value)) ||
      this.options.maxSpeed <= 0 ||
      this.options.softening <= 0 ||
      this.options.damping < 0 ||
      this.options.expansionAmplitude < 0 ||
      this.options.expansionAmplitude >= 1
    ) {
      throw new RangeError('Particle physics options are outside stable bounds.')
    }
    this.initializeParticles()
  }

  get particleCount() {
    return this.positions.length / 3
  }

  get shockwaveRadius() {
    return this.shockwave
      ? this.shockwaveAge * this.shockwave.speed
      : null
  }

  triggerShockwave(wave: Shockwave) {
    if (
      !Number.isFinite(wave.strength) ||
      !Number.isFinite(wave.speed) ||
      !Number.isFinite(wave.thickness) ||
      !Number.isFinite(wave.x) ||
      !Number.isFinite(wave.y) ||
      !Number.isFinite(wave.z) ||
      wave.strength <= 0 ||
      wave.speed <= 0 ||
      wave.thickness <= 0
    ) {
      throw new RangeError('Shockwave values must be finite and positive.')
    }
    this.shockwave = wave
    this.shockwaveAge = 0
  }

  step(
    deltaSeconds: number,
    fields: readonly ParticleForceField[],
    expansion: number,
  ) {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return
    if (!Number.isFinite(expansion)) {
      throw new RangeError('Galaxy expansion must be finite.')
    }

    const delta = Math.min(deltaSeconds, MAX_DELTA_SECONDS)
    const expansionTarget = Math.max(-1, Math.min(1, expansion))
    const expansionBlend = 1 - Math.exp(-this.options.expansionDamping * delta)
    this.expansionAmount +=
      (expansionTarget - this.expansionAmount) * expansionBlend
    const dampingFactor = Math.exp(-this.options.damping * delta)
    const softeningSquared = this.options.softening ** 2
    const wave = this.shockwave
    const waveRadius = wave ? this.shockwaveAge * wave.speed : 0
    const halfWidth = wave ? wave.thickness * 0.5 : 0
    const expansionScale =
      1 + this.expansionAmount * this.options.expansionAmplitude

    for (let particle = 0; particle < this.particleCount; particle += 1) {
      const offset = particle * 3
      const x = this.positions[offset]
      const y = this.positions[offset + 1]
      const z = this.positions[offset + 2]
      const radius = this.radii[particle]
      const angularSpeed = this.angularSpeeds[particle]
      const radialLengthSquared = x * x + z * z
      const radialLength = Math.sqrt(radialLengthSquared)
      const safeRadialLength = Math.max(radialLength, 1e-5)
      const radialDirectionX = x / safeRadialLength
      const radialDirectionZ = z / safeRadialLength
      const radialError =
        radius * expansionScale - radialLength
      let accelerationX =
        radialDirectionX * radialError * this.options.restorationStrength
      let accelerationY =
        (this.originalPositions[offset + 1] - y) *
        this.options.restorationStrength
      let accelerationZ =
        radialDirectionZ * radialError * this.options.restorationStrength

      const centralGravity =
        angularSpeed * angularSpeed +
        this.options.gravityStrength / (radius + this.options.softening)
      accelerationX -= x * centralGravity
      accelerationZ -= z * centralGravity

      for (const field of fields) {
        if (!field.active || field.radius <= 0 || field.strength === 0) continue

        const dx = field.x - x
        const dy = field.y - y
        const dz = field.z - z
        if (
          Math.abs(dx) >= field.radius ||
          Math.abs(dy) >= field.radius ||
          Math.abs(dz) >= field.radius
        ) {
          continue
        }
        const distanceSquared = dx * dx + dy * dy + dz * dz
        const distance = Math.sqrt(distanceSquared)
        if (distance >= field.radius || distance <= 1e-5) continue

        const remaining = 1 - distance / field.radius
        const falloff = remaining * remaining
        const direction = field.mode === 'repel' ? -1 : 1
        const force =
          (field.strength * falloff * direction) /
          (this.masses[particle] * Math.max(distance, this.options.softening))

        if (field.mode === 'gravity') {
          const softenedDistance =
            (distanceSquared + softeningSquared) * Math.sqrt(distanceSquared + softeningSquared)
          const gravity = (field.strength * falloff) / softenedDistance
          accelerationX += dx * gravity
          accelerationY += dy * gravity
          accelerationZ += dz * gravity
        } else {
          accelerationX += dx * force
          accelerationY += dy * force
          accelerationZ += dz * force
        }

        if (field.swirl !== 0 && radialLength > 1e-5) {
          accelerationX += (-z / radialLength) * field.swirl * falloff
          accelerationZ += (x / radialLength) * field.swirl * falloff
        }
      }

      if (wave && halfWidth > 0) {
        const dx = x - wave.x
        const dy = y - wave.y
        const dz = z - wave.z
        if (
          Math.abs(dx) < waveRadius + halfWidth &&
          Math.abs(dy) < waveRadius + halfWidth &&
          Math.abs(dz) < waveRadius + halfWidth
        ) {
          const distance = Math.sqrt(dx * dx + dy * dy + dz * dz)
          const shellDistance = Math.abs(distance - waveRadius)
          if (distance > 1e-5 && shellDistance < halfWidth) {
            const shellFalloff = 1 - shellDistance / halfWidth
            const impulse =
              (wave.strength * shellFalloff) / this.masses[particle]
            accelerationX += (dx / distance) * impulse
            accelerationY += (dy / distance) * impulse
            accelerationZ += (dz / distance) * impulse
          }
        }
      }

      let disturbanceVelocityX =
        (this.velocities[offset] + accelerationX * delta) * dampingFactor
      let disturbanceVelocityY =
        (this.velocities[offset + 1] + accelerationY * delta) * dampingFactor
      let disturbanceVelocityZ =
        (this.velocities[offset + 2] + accelerationZ * delta) * dampingFactor
      const orbitalVelocityX = -z * angularSpeed
      const orbitalVelocityZ = x * angularSpeed
      let velocityX = disturbanceVelocityX + orbitalVelocityX
      let velocityY = disturbanceVelocityY
      let velocityZ = disturbanceVelocityZ + orbitalVelocityZ
      const speedSquared =
        velocityX * velocityX + velocityY * velocityY + velocityZ * velocityZ
      if (speedSquared > this.options.maxSpeed ** 2) {
        const clamp = this.options.maxSpeed / Math.sqrt(speedSquared)
        velocityX *= clamp
        velocityY *= clamp
        velocityZ *= clamp
        disturbanceVelocityX = velocityX - orbitalVelocityX
        disturbanceVelocityY = velocityY
        disturbanceVelocityZ = velocityZ - orbitalVelocityZ
      }

      this.velocities[offset] = disturbanceVelocityX
      this.velocities[offset + 1] = disturbanceVelocityY
      this.velocities[offset + 2] = disturbanceVelocityZ
      this.positions[offset] = x + velocityX * delta
      this.positions[offset + 1] = y + velocityY * delta
      this.positions[offset + 2] = z + velocityZ * delta
    }

    if (wave) {
      this.shockwaveAge += delta
      if (this.shockwaveAge * wave.speed > 12) this.clearShockwave()
    }
  }

  reset() {
    this.positions.set(this.originalPositions)
    this.velocities.fill(0)
    this.expansionAmount = 0
    this.clearShockwave()
  }

  clearShockwave() {
    this.shockwave = null
    this.shockwaveAge = 0
  }

  private initializeParticles() {
    for (let particle = 0; particle < this.particleCount; particle += 1) {
      const offset = particle * 3
      const radius = Math.hypot(
        this.originalPositions[offset],
        this.originalPositions[offset + 2],
      )
      this.radii[particle] = radius
      this.angularSpeeds[particle] =
        this.options.orbitalSpeed / (radius + 0.42)
      this.masses[particle] = 0.75 + Math.min(radius / 5.3, 1) * 0.5
    }
  }
}
