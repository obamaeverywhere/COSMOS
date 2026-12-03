import assert from 'node:assert/strict'
import test from 'node:test'
import { performance } from 'node:perf_hooks'

const {
  SOLAR_SYSTEM_PLANETS,
} = await import(process.env.COSMOS_SOLAR_DATA_MODULE)
const {
  calculateOrbitalPosition,
  createOrbitPath,
  SolarSystemClock,
  toVisualPosition,
} = await import(process.env.COSMOS_SOLAR_MECHANICS_MODULE)

const DAYS_PER_YEAR = 365.2568983

function circularElements(semiMajorAxisAu = 1) {
  const periodDays = DAYS_PER_YEAR * semiMajorAxisAu ** 1.5
  return {
    semiMajorAxisAu,
    semiMajorAxisRateAuPerCentury: 0,
    eccentricity: 0,
    eccentricityRatePerCentury: 0,
    inclinationDeg: 0,
    inclinationRateDegPerCentury: 0,
    meanLongitudeDeg: 30,
    meanLongitudeRateDegPerCentury: (360 * 36_525) / periodDays,
    longitudePerihelionDeg: 0,
    longitudePerihelionRateDegPerCentury: 0,
    longitudeAscendingNodeDeg: 0,
    longitudeAscendingNodeRateDegPerCentury: 0,
  }
}

test('JPL planet definitions contain finite, bound Keplerian elements', () => {
  assert.equal(SOLAR_SYSTEM_PLANETS.length, 8)
  for (const planet of SOLAR_SYSTEM_PLANETS) {
    const position = calculateOrbitalPosition(planet.elements, 0)
    assert.ok(Object.values(position).every(Number.isFinite))
    assert.ok(planet.elements.semiMajorAxisAu > 0)
    assert.ok(planet.elements.eccentricity >= 0)
    assert.ok(planet.elements.eccentricity < 1)
  }
})

test('circular orbit preserves its radius and returns after one orbital period', () => {
  const elements = circularElements(2.4)
  const periodDays = DAYS_PER_YEAR * 2.4 ** 1.5
  const start = calculateOrbitalPosition(elements, 0)
  const quarter = calculateOrbitalPosition(elements, periodDays / 4)
  const end = calculateOrbitalPosition(elements, periodDays)

  assert.ok(Math.abs(Math.hypot(start.x, start.y, start.z) - 2.4) < 1e-10)
  assert.ok(Math.abs(Math.hypot(quarter.x, quarter.y, quarter.z) - 2.4) < 1e-10)
  assert.ok(Math.hypot(start.x - end.x, start.y - end.y, start.z - end.z) < 1e-9)
})

test('eccentric orbit reaches perihelion and aphelion at the expected distances', () => {
  const semiMajorAxisAu = 3
  const eccentricity = 0.4
  const periodDays = DAYS_PER_YEAR * semiMajorAxisAu ** 1.5
  const elements = {
    ...circularElements(semiMajorAxisAu),
    eccentricity,
    meanLongitudeDeg: 0,
  }
  const perihelion = calculateOrbitalPosition(elements, 0)
  const aphelion = calculateOrbitalPosition(elements, periodDays / 2)

  assert.ok(
    Math.abs(Math.hypot(perihelion.x, perihelion.y, perihelion.z) -
      semiMajorAxisAu * (1 - eccentricity)) < 1e-9,
  )
  assert.ok(
    Math.abs(Math.hypot(aphelion.x, aphelion.y, aphelion.z) -
      semiMajorAxisAu * (1 + eccentricity)) < 1e-9,
  )
})

test('orbital calculations are deterministic for the same epoch and elements', () => {
  const elements = SOLAR_SYSTEM_PLANETS[4].elements
  assert.deepEqual(
    calculateOrbitalPosition(elements, 12_345.678),
    calculateOrbitalPosition(elements, 12_345.678),
  )
})

test('orbit path generation is bounded, finite, and closes its loop', () => {
  const elements = circularElements(1.7)
  const path = createOrbitPath(elements, DAYS_PER_YEAR * 1.7 ** 1.5, 96)

  assert.equal(path.length, 97 * 3)
  assert.ok([...path].every(Number.isFinite))
  assert.ok(Math.hypot(path[0] - path.at(-3), path[1] - path.at(-2), path[2] - path.at(-1)) < 1e-5)
})

test('simulation clock advances in days, respects pause/speed, and resets deterministically', () => {
  const clock = new SolarSystemClock()

  assert.equal(clock.julianDay, 2_451_545)
  assert.equal(clock.advance(2, 1, false), 2)
  assert.equal(clock.daysSinceJ2000, 2)
  assert.equal(clock.julianDay, 2_451_547)
  assert.equal(clock.advance(3, 2, true), 0)
  assert.equal(clock.daysSinceJ2000, 2)
  assert.equal(clock.advance(1, 0.5, false), 0.5)
  assert.equal(clock.daysSinceJ2000, 2.5)
  clock.reset()
  assert.equal(clock.daysSinceJ2000, 0)
  assert.equal(clock.julianDay, 2_451_545)
  assert.equal(clock.advance(1, 1, false), 1)
})

test('invalid orbital inputs and simulation boundaries are rejected', () => {
  const elements = circularElements()

  assert.throws(
    () => calculateOrbitalPosition({ ...elements, semiMajorAxisAu: 0 }, 0),
    RangeError,
  )
  assert.throws(
    () => calculateOrbitalPosition({ ...elements, eccentricity: 1 }, 0),
    RangeError,
  )
  assert.throws(() => calculateOrbitalPosition(elements, Number.NaN), RangeError)
  assert.throws(() => createOrbitPath(elements, 0), RangeError)
  assert.throws(() => createOrbitPath(elements, 10, 2), RangeError)
  assert.throws(() => new SolarSystemClock().advance(-1, 1, false), RangeError)
  assert.throws(() => new SolarSystemClock().advance(1, 0, false), RangeError)
  assert.throws(
    () => new SolarSystemClock().advance(Number.POSITIVE_INFINITY, 1, false),
    RangeError,
  )
})

test('diagnostic benchmark: eight orbital positions remain inexpensive per update', () => {
  const outputs = SOLAR_SYSTEM_PLANETS.map(() => ({ x: 0, y: 0, z: 0 }))
  const visual = { x: 0, y: 0, z: 0 }
  const timings = []
  for (let sample = 0; sample < 7; sample += 1) {
    const start = performance.now()
    for (let frame = 0; frame < 1_000; frame += 1) {
      for (let index = 0; index < SOLAR_SYSTEM_PLANETS.length; index += 1) {
        calculateOrbitalPosition(
          SOLAR_SYSTEM_PLANETS[index].elements,
          frame / 60,
          outputs[index],
        )
        toVisualPosition(outputs[index], visual)
      }
    }
    timings.push((performance.now() - start) / 1_000)
  }
  timings.sort((left, right) => left - right)
  console.log(
    `Solar System CPU diagnostic: median ${timings[3].toFixed(4)} ms for eight body updates`,
  )
  assert.ok(Number.isFinite(timings[3]))
})
