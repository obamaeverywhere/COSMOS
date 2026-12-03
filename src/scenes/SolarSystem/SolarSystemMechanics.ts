import type { PlanetaryElements } from '../../universe/solarSystemData'

export const DAYS_PER_SIMULATED_SECOND = 1
export const SOLAR_SYSTEM_EPOCH_JULIAN_DAY = 2_451_545
export const VISUAL_DISTANCE_SCALE = 2
const DAYS_PER_CENTURY = 36_525
const DEGREES_TO_RADIANS = Math.PI / 180

export type Vector3Value = {
  x: number
  y: number
  z: number
}

export function calculateOrbitalPosition(
  elements: PlanetaryElements,
  daysSinceJ2000: number,
  out: Vector3Value = { x: 0, y: 0, z: 0 },
): Vector3Value {
  if (!Number.isFinite(daysSinceJ2000)) {
    throw new RangeError('Orbital time must be a finite number of days.')
  }
  validateElements(elements)

  const centuries = daysSinceJ2000 / DAYS_PER_CENTURY
  const semiMajorAxis =
    elements.semiMajorAxisAu +
    elements.semiMajorAxisRateAuPerCentury * centuries
  const eccentricity =
    elements.eccentricity +
    elements.eccentricityRatePerCentury * centuries
  const inclination =
    (elements.inclinationDeg +
      elements.inclinationRateDegPerCentury * centuries) *
    DEGREES_TO_RADIANS
  const meanLongitude =
    elements.meanLongitudeDeg +
    elements.meanLongitudeRateDegPerCentury * centuries
  const longitudePerihelion =
    elements.longitudePerihelionDeg +
    elements.longitudePerihelionRateDegPerCentury * centuries
  const ascendingNode =
    (elements.longitudeAscendingNodeDeg +
      elements.longitudeAscendingNodeRateDegPerCentury * centuries) *
    DEGREES_TO_RADIANS
  const correction = elements.anomalyCorrection
  const correctionPhase = correction
    ? correction.f * centuries * DEGREES_TO_RADIANS
    : 0
  const meanAnomaly =
    (meanLongitude -
      longitudePerihelion +
      (correction
        ? correction.b * centuries ** 2 +
          correction.c * Math.cos(correctionPhase) +
          correction.s * Math.sin(correctionPhase)
        : 0)) *
    DEGREES_TO_RADIANS
  const normalizedMeanAnomaly =
    ((meanAnomaly + Math.PI) % (2 * Math.PI) + 2 * Math.PI) %
      (2 * Math.PI) -
    Math.PI

  let eccentricAnomaly =
    normalizedMeanAnomaly +
    eccentricity * Math.sin(normalizedMeanAnomaly)
  for (let iteration = 0; iteration < 10; iteration += 1) {
    const residual =
      eccentricAnomaly -
      eccentricity * Math.sin(eccentricAnomaly) -
      normalizedMeanAnomaly
    const correctionAngle =
      residual / (1 - eccentricity * Math.cos(eccentricAnomaly))
    eccentricAnomaly -= correctionAngle
    if (Math.abs(correctionAngle) <= 1e-13) break
  }

  const xPerifocal =
    semiMajorAxis * (Math.cos(eccentricAnomaly) - eccentricity)
  const yPerifocal =
    semiMajorAxis *
    Math.sqrt(1 - eccentricity ** 2) *
    Math.sin(eccentricAnomaly)
  const argumentOfPerihelion =
    (longitudePerihelion * DEGREES_TO_RADIANS) - ascendingNode
  const cosPerihelion = Math.cos(argumentOfPerihelion)
  const sinPerihelion = Math.sin(argumentOfPerihelion)
  const cosNode = Math.cos(ascendingNode)
  const sinNode = Math.sin(ascendingNode)
  const cosInclination = Math.cos(inclination)
  const sinInclination = Math.sin(inclination)

  out.x =
    (cosPerihelion * cosNode -
      sinPerihelion * sinNode * cosInclination) *
      xPerifocal +
    (-sinPerihelion * cosNode -
      cosPerihelion * sinNode * cosInclination) *
      yPerifocal
  out.y =
    (cosPerihelion * sinNode +
      sinPerihelion * cosNode * cosInclination) *
      xPerifocal +
    (-sinPerihelion * sinNode +
      cosPerihelion * cosNode * cosInclination) *
      yPerifocal
  out.z =
    sinPerihelion * sinInclination * xPerifocal +
    cosPerihelion * sinInclination * yPerifocal
  return out
}

export function toVisualPosition(
  positionAu: Vector3Value,
  out: Vector3Value,
  distanceScale = VISUAL_DISTANCE_SCALE,
): Vector3Value {
  if (!Number.isFinite(distanceScale) || distanceScale <= 0) {
    throw new RangeError('Visual distance scale must be finite and positive.')
  }
  const radiusAu = Math.hypot(positionAu.x, positionAu.y, positionAu.z)
  if (radiusAu === 0) {
    out.x = 0
    out.y = 0
    out.z = 0
    return out
  }
  const visualRadius = distanceScale * Math.log1p(radiusAu)
  const ratio = visualRadius / radiusAu
  out.x = positionAu.x * ratio
  out.y = positionAu.z * ratio
  out.z = -positionAu.y * ratio
  return out
}

export function createOrbitPath(
  elements: PlanetaryElements,
  orbitalPeriodDays: number,
  segments = 256,
): Float32Array {
  if (!Number.isFinite(orbitalPeriodDays) || orbitalPeriodDays <= 0) {
    throw new RangeError('Orbital period must be finite and positive.')
  }
  if (!Number.isInteger(segments) || segments < 3) {
    throw new RangeError('Orbit path requires at least three segments.')
  }
  const positions = new Float32Array((segments + 1) * 3)
  const orbitalPosition = { x: 0, y: 0, z: 0 }
  const visualPosition = { x: 0, y: 0, z: 0 }
  for (let index = 0; index <= segments; index += 1) {
    const days = (orbitalPeriodDays * index) / segments
    calculateOrbitalPosition(elements, days, orbitalPosition)
    toVisualPosition(orbitalPosition, visualPosition)
    const offset = index * 3
    positions[offset] = visualPosition.x
    positions[offset + 1] = visualPosition.y
    positions[offset + 2] = visualPosition.z
  }
  return positions
}

export class SolarSystemClock {
  private currentDays = 0

  get daysSinceJ2000() {
    return this.currentDays
  }

  get julianDay() {
    return SOLAR_SYSTEM_EPOCH_JULIAN_DAY + this.currentDays
  }

  advance(deltaSeconds: number, speed: number, paused: boolean) {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError('Frame delta must be finite and non-negative.')
    }
    if (!Number.isFinite(speed) || speed <= 0) {
      throw new RangeError('Simulation speed must be finite and positive.')
    }
    if (paused || deltaSeconds === 0) return 0
    const advancedDays = deltaSeconds * speed * DAYS_PER_SIMULATED_SECOND
    this.currentDays += advancedDays
    return advancedDays
  }

  reset() {
    this.currentDays = 0
  }
}

function validateElements(elements: PlanetaryElements) {
  const numericValues = [
    elements.semiMajorAxisAu,
    elements.semiMajorAxisRateAuPerCentury,
    elements.eccentricity,
    elements.eccentricityRatePerCentury,
    elements.inclinationDeg,
    elements.inclinationRateDegPerCentury,
    elements.meanLongitudeDeg,
    elements.meanLongitudeRateDegPerCentury,
    elements.longitudePerihelionDeg,
    elements.longitudePerihelionRateDegPerCentury,
    elements.longitudeAscendingNodeDeg,
    elements.longitudeAscendingNodeRateDegPerCentury,
  ]
  if (
    !numericValues.every(Number.isFinite) ||
    (elements.anomalyCorrection &&
      !Object.values(elements.anomalyCorrection).every(Number.isFinite))
  ) {
    throw new RangeError('Orbital elements must contain only finite numbers.')
  }
  if (
    elements.semiMajorAxisAu <= 0 ||
    elements.eccentricity < 0 ||
    elements.eccentricity >= 1
  ) {
    throw new RangeError(
      'Orbital elements require a positive semi-major axis and eccentricity in [0, 1).',
    )
  }
}
