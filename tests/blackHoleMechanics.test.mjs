import assert from 'node:assert/strict'
import test from 'node:test'
import { performance } from 'node:perf_hooks'

const {
  BLACK_HOLE_PARAMETER_LIMITS,
  BlackHoleSimulation,
  DEFAULT_BLACK_HOLE_PARAMETERS,
  calculateApproximateLensingDisplacement,
  getBlackHoleRadii,
  validateBlackHoleParameters,
} = await import(process.env.COSMOS_BLACK_HOLE_MECHANICS_MODULE)

test('Schwarzschild, photon-sphere, and ISCO radii scale with mass', () => {
  const tenSolarMasses = getBlackHoleRadii(10)
  const twentySolarMasses = getBlackHoleRadii(20)

  assert.ok(Math.abs(tenSolarMasses.eventHorizonKm - 29.533) < 0.01)
  assert.equal(tenSolarMasses.photonSphereKm, tenSolarMasses.eventHorizonKm * 1.5)
  assert.equal(tenSolarMasses.iscoKm, tenSolarMasses.eventHorizonKm * 3)
  assert.equal(
    twentySolarMasses.eventHorizonKm,
    tenSolarMasses.eventHorizonKm * 2,
  )
})

test('black hole controls accept valid bounds and reject unsafe values', () => {
  assert.deepEqual(
    validateBlackHoleParameters(DEFAULT_BLACK_HOLE_PARAMETERS),
    DEFAULT_BLACK_HOLE_PARAMETERS,
  )
  assert.throws(
    () =>
      validateBlackHoleParameters({
        ...DEFAULT_BLACK_HOLE_PARAMETERS,
        massSolar: Number.NaN,
      }),
    RangeError,
  )
  assert.throws(
    () =>
      validateBlackHoleParameters({
        ...DEFAULT_BLACK_HOLE_PARAMETERS,
        particleCount: BLACK_HOLE_PARAMETER_LIMITS.particleCount.max + 1,
      }),
    RangeError,
  )
})

test('screen-space lensing approximation is monotonic and bounded', () => {
  assert.equal(calculateApproximateLensingDisplacement(2, 0), 0)
  assert.ok(
    calculateApproximateLensingDisplacement(2, 1) >
      calculateApproximateLensingDisplacement(4, 1),
  )
  assert.equal(calculateApproximateLensingDisplacement(0, 2), 1.1)
  assert.throws(
    () => calculateApproximateLensingDisplacement(Number.NaN, 1),
    RangeError,
  )
  assert.throws(
    () => calculateApproximateLensingDisplacement(1, 2.1),
    RangeError,
  )
})

test('test particle starts deterministically with normalized position and velocity', () => {
  const simulation = new BlackHoleSimulation()
  const secondSimulation = new BlackHoleSimulation()
  simulation.launch(6, 1, 0.5)
  secondSimulation.launch(6, 1, 2)
  const particle = simulation.particle

  assert.ok(particle)
  assert.deepEqual([...particle.position], [6, 0, 0])
  assert.equal(particle.massDisplay, 0.5)
  assert.ok(particle.velocity[2] > 0)
  assert.deepEqual([...particle.position], [...secondSimulation.particle.position])
  assert.deepEqual([...particle.velocity], [...secondSimulation.particle.velocity])
})

test('circular test-particle orbit remains bounded under fixed-step integration', () => {
  const simulation = new BlackHoleSimulation()
  const radiusRs = 6
  simulation.launch(radiusRs, 1, 1)

  for (let frame = 0; frame < 300; frame += 1) {
    simulation.advance(0.05, 1, false)
  }

  const particle = simulation.particle
  assert.ok(particle)
  const radius = Math.hypot(...particle.position)
  assert.ok(Math.abs(radius - radiusRs) < 0.025, `orbit radius drifted to ${radius}`)
  assert.equal(particle.status, 'orbiting')
  assert.ok(particle.trajectoryLength > 10)
})

test('sub-horizon radial trajectories stop at the display horizon boundary', () => {
  const simulation = new BlackHoleSimulation()
  simulation.launch(3.2, 0.1, 1)

  for (let frame = 0; frame < 240; frame += 1) {
    simulation.advance(0.05, 2, false)
  }

  assert.ok(simulation.particle)
  assert.equal(simulation.particle.status, 'at-horizon-boundary')
})

test('simulation time pauses, advances with speed, and reset clears particle state', () => {
  const simulation = new BlackHoleSimulation()
  simulation.launch(6, 1, 1)
  simulation.advance(0.05, 1, false)
  const elapsed = simulation.elapsedModelTime
  assert.ok(elapsed > 0)

  simulation.advance(0.1, 2, true)
  assert.equal(simulation.elapsedModelTime, elapsed)
  simulation.advance(0.05, 2, false)
  assert.ok(simulation.elapsedModelTime > elapsed)

  simulation.reset()
  assert.equal(simulation.elapsedModelTime, 0)
  assert.equal(simulation.particle, null)
})

test('invalid particle inputs and simulation boundaries are rejected', () => {
  const simulation = new BlackHoleSimulation()
  assert.throws(() => simulation.launch(1, 1, 1), RangeError)
  assert.throws(() => simulation.launch(6, 0, 1), RangeError)
  assert.throws(() => simulation.advance(-1, 1, false), RangeError)
  assert.throws(() => simulation.advance(1, 0, false), RangeError)
  assert.throws(() => getBlackHoleRadii(0), RangeError)
})

test('diagnostic benchmark: one test-particle simulation remains inexpensive', () => {
  const timings = []
  for (let sample = 0; sample < 5; sample += 1) {
    const simulation = new BlackHoleSimulation()
    simulation.launch(6, 1, 1)
    const start = performance.now()
    for (let frame = 0; frame < 600; frame += 1) {
      simulation.advance(1 / 60, 1, false)
    }
    timings.push((performance.now() - start) / 600)
  }
  timings.sort((left, right) => left - right)
  console.log(
    `Black Hole CPU diagnostic: median ${timings[2].toFixed(4)} ms per one-particle frame update`,
  )
  assert.ok(Number.isFinite(timings[2]))
})
