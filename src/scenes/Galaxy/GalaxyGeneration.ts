export type GalaxyAppearance = {
  core: string
  innerArm: string
  outerArm: string
  edge: string
}

export type GalaxyGenerationConfig = {
  seed: number
  particleCount: number
  armCount: number
  coreRadius: number
  outerRadius: number
  coreFraction: number
  coreDistributionExponent: number
  armDistributionExponent: number
  spiralTightness: number
  innerColorThreshold: number
  appearance: GalaxyAppearance
}

export type GalaxyParticleData = {
  positions: Float32Array
  colors: Float32Array
  sizes: Float32Array
  tidalStress: Float32Array
}

export const DEFAULT_OBSERVATORY_GENERATION: GalaxyGenerationConfig = {
  seed: 2701,
  particleCount: 72_000,
  armCount: 4,
  coreRadius: 1.25,
  outerRadius: 5.3,
  coreFraction: 0.2,
  coreDistributionExponent: 2.6,
  armDistributionExponent: 0.72,
  spiralTightness: 1.45,
  innerColorThreshold: 0.22,
  appearance: {
    core: '#ffd8a1',
    innerArm: '#3de0ff',
    outerArm: '#3a6bff',
    edge: '#8b5cf6',
  },
}

function randomGenerator(seed: number) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return (value - 1) / 2147483646
  }
}

function hexToLinearRgb(hex: string) {
  const normalized = hex.replace(/^#/, '')
  if (!/^[\da-f]{6}$/i.test(normalized)) {
    throw new TypeError(`Invalid galaxy color: ${hex}`)
  }
  const channels = [0, 2, 4].map((offset) => {
    const channel = Number.parseInt(normalized.slice(offset, offset + 2), 16) / 255
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return channels as [number, number, number]
}

function mixColors(
  from: readonly number[],
  to: readonly number[],
  amount: number,
) {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ]
}

function validateConfig(config: GalaxyGenerationConfig) {
  if (
    !Number.isInteger(config.seed) ||
    config.seed <= 0 ||
    !Number.isInteger(config.particleCount) ||
    config.particleCount < 1 ||
    !Number.isInteger(config.armCount) ||
    config.armCount < 2 ||
    !Number.isFinite(config.coreRadius) ||
    !Number.isFinite(config.outerRadius) ||
    config.coreRadius <= 0 ||
    config.outerRadius <= config.coreRadius ||
    !Number.isFinite(config.coreFraction) ||
    config.coreFraction < 0 ||
    config.coreFraction > 1 ||
    !Number.isFinite(config.coreDistributionExponent) ||
    config.coreDistributionExponent <= 0 ||
    !Number.isFinite(config.armDistributionExponent) ||
    config.armDistributionExponent <= 0 ||
    !Number.isFinite(config.spiralTightness) ||
    !Number.isFinite(config.innerColorThreshold) ||
    config.innerColorThreshold <= 0 ||
    config.innerColorThreshold >= 0.68
  ) {
    throw new RangeError('Galaxy generation parameters are invalid.')
  }
}

export function generateGalaxyParticles(
  config: GalaxyGenerationConfig,
): GalaxyParticleData {
  validateConfig(config)
  const random = randomGenerator(config.seed)
  const positions = new Float32Array(config.particleCount * 3)
  const colors = new Float32Array(config.particleCount * 3)
  const sizes = new Float32Array(config.particleCount)
  const tidalStress = new Float32Array(config.particleCount)
  const coreColor = hexToLinearRgb(config.appearance.core)
  const innerColor = hexToLinearRgb(config.appearance.innerArm)
  const outerColor = hexToLinearRgb(config.appearance.outerArm)
  const edgeColor = hexToLinearRgb(config.appearance.edge)
  const armThickness = 0.34 * (config.outerRadius / 5.3)

  for (let index = 0; index < config.particleCount; index += 1) {
    const isCore = random() < config.coreFraction
    const radius = isCore
      ? Math.pow(random(), config.coreDistributionExponent) * config.coreRadius
      : Math.pow(random(), config.armDistributionExponent) * config.outerRadius
    const arm = Math.floor(random() * config.armCount)
    const armAngle = (arm / config.armCount) * Math.PI * 2
    const spiralAngle =
      armAngle + Math.log(radius + config.coreRadius * 0.144) * config.spiralTightness
    const scatter = isCore ? 1.3 : 0.22 + radius * 0.035
    const angle = spiralAngle + (random() - 0.5) * scatter
    const spread = isCore
      ? radius
      : radius + (random() - 0.5) * armThickness
    const offset = index * 3

    positions[offset] = Math.cos(angle) * spread
    positions[offset + 1] = (random() - 0.5) * (0.08 + radius * 0.035)
    positions[offset + 2] = Math.sin(angle) * spread

    const normalizedRadius = Math.min(radius / config.outerRadius, 1)
    let color: number[]
    const innerThreshold = config.innerColorThreshold
    if (normalizedRadius < innerThreshold) {
      color = mixColors(coreColor, innerColor, normalizedRadius / innerThreshold)
    } else if (normalizedRadius < 0.68) {
      color = mixColors(
        innerColor,
        outerColor,
        (normalizedRadius - innerThreshold) / (0.68 - innerThreshold),
      )
    } else {
      color = mixColors(outerColor, edgeColor, (normalizedRadius - 0.68) / 0.32)
    }

    const brightness = 0.65 + random() * 0.75
    colors[offset] = color[0] * brightness
    colors[offset + 1] = color[1] * brightness
    colors[offset + 2] = color[2] * brightness
    sizes[index] = 0.65 + Math.pow(random(), 3) * 1.35
  }

  return { positions, colors, sizes, tidalStress }
}
