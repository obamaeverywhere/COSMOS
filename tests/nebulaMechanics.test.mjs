import assert from 'node:assert/strict'
import test from 'node:test'

const {
  DEFAULT_NEBULA_PARAMETERS,
  NEBULA_PARAMETER_LIMITS,
  NebulaSimulation,
  generateNebula,
  validateNebulaParameters,
} = await import(process.env.COSMOS_NEBULA_MECHANICS_MODULE)

test('procedural generation is deterministic for the same seed and count', () => {
  const first = generateNebula(42, 2_000)
  const second = generateNebula(42, 2_000)
  assert.deepEqual(first.positions, second.positions)
  assert.deepEqual(first.dustPositions, second.dustPositions)
  assert.deepEqual(first.starPositions, second.starPositions)
})

test('different seeds produce different clumps, filaments, and stars', () => {
  const first = generateNebula(42, 2_000)
  const second = generateNebula(43, 2_000)
  assert.notDeepEqual(first.positions, second.positions)
  assert.notDeepEqual(first.starPositions, second.starPositions)
})

test('generation returns layered distributions with bounded visual attributes', () => {
  const cloud = generateNebula(19, 3_000)
  assert.equal(cloud.positions.length, 9_000)
  assert.equal(cloud.densities.length, 3_000)
  assert.ok(cloud.dustPositions.length >= 700 * 3)
  assert.ok(cloud.starPositions.length > 0)
  for (const values of [cloud.densities, cloud.temperatures, cloud.ionization]) {
    assert.ok([...values].every((value) => Number.isFinite(value) && value >= 0 && value <= 1))
  }
})

test('cloud density and turbulence parameters change bounded particle motion', () => {
  const generation = generateNebula(27, 2_000)
  const denseCloud = new NebulaSimulation(generation)
  const diffuseCloud = new NebulaSimulation(generation)
  denseCloud.startCollapse()
  diffuseCloud.startCollapse()
  denseCloud.advance(
    1 / 30,
    1,
    false,
    { density: 1.6, turbulence: 0 },
    0,
  )
  diffuseCloud.advance(
    1 / 30,
    1,
    false,
    { density: 0.25, turbulence: 0 },
    0,
  )
  assert.notDeepEqual(denseCloud.positions, diffuseCloud.positions)

  const calm = new NebulaSimulation(generation)
  const turbulent = new NebulaSimulation(generation)
  calm.advance(1 / 30, 1, false, { density: 0.9, turbulence: 0 }, 0)
  turbulent.advance(1 / 30, 1, false, { density: 0.9, turbulence: 1 }, 0)
  assert.notDeepEqual(calm.positions, turbulent.positions)
  assert.ok([...turbulent.positions].every(Number.isFinite))
})

test('open palm dispersion and fist contraction move the cloud in opposite directions', () => {
  const generation = generateNebula(91, 2_000)
  const neutral = new NebulaSimulation(generation)
  const dispersed = new NebulaSimulation(generation)
  const contracted = new NebulaSimulation(generation)
  const settings = { density: 0.9, turbulence: 0 }

  for (let frame = 0; frame < 60; frame += 1) {
    neutral.advance(1 / 30, 1, false, settings, 0)
    dispersed.advance(1 / 30, 1, false, settings, 1)
    contracted.advance(1 / 30, 1, false, settings, -1)
  }
  const radius = (positions) => Math.hypot(positions[0], positions[1], positions[2])
  assert.ok(radius(dispersed.positions) > radius(neutral.positions))
  assert.ok(radius(contracted.positions) < radius(neutral.positions))
})

test('collapse experiment advances through illustrative stages and remains bounded', () => {
  const simulation = new NebulaSimulation(generateNebula(3, 2_000))
  simulation.startCollapse()
  assert.equal(simulation.collapseStage, 1)
  for (let frame = 0; frame < 45; frame += 1) {
    simulation.advance(0.1, 2, false, { density: 1, turbulence: 0.2 }, 0)
  }
  assert.equal(simulation.collapseStage, 2)
  for (let frame = 0; frame < 45; frame += 1) {
    simulation.advance(0.1, 2, false, { density: 1, turbulence: 0.2 }, 0)
  }
  assert.equal(simulation.collapseStage, 3)
  assert.ok([...simulation.positions].every(Number.isFinite))
})

test('simulation time pauses, advances, and reset restores its seeded cloud', () => {
  const generation = generateNebula(7, 2_000)
  const simulation = new NebulaSimulation(generation)
  const settings = { density: 0.9, turbulence: 0.4 }
  simulation.advance(0.1, 1, true, settings, 1)
  assert.equal(simulation.elapsedSeconds, 0)
  assert.deepEqual(simulation.positions, generation.positions)

  simulation.advance(0.1, 1, false, settings, 1)
  assert.ok(simulation.elapsedSeconds > 0)
  simulation.reset()
  assert.equal(simulation.elapsedSeconds, 0)
  assert.equal(simulation.collapseStage, 0)
  assert.deepEqual(simulation.positions, generation.positions)
})

test('restarting collapse restores the seed layout before starting at the dense stage', () => {
  const generation = generateNebula(15, 2_000)
  const simulation = new NebulaSimulation(generation)
  simulation.startCollapse()
  for (let frame = 0; frame < 10; frame += 1) {
    simulation.advance(1 / 30, 1, false, { density: 1, turbulence: 0.4 }, 0)
  }
  simulation.startCollapse()
  assert.equal(simulation.collapseStage, 1)
  assert.equal(simulation.elapsedSeconds, 0)
  assert.notDeepEqual(simulation.positions, generation.positions)
  assert.ok([...simulation.positions].every(Number.isFinite))
})

test('parameter and generation boundaries reject invalid input', () => {
  assert.equal(validateNebulaParameters(DEFAULT_NEBULA_PARAMETERS), DEFAULT_NEBULA_PARAMETERS)
  assert.throws(
    () => generateNebula(-1, DEFAULT_NEBULA_PARAMETERS.particleCount),
    RangeError,
  )
  assert.throws(
    () => generateNebula(1, NEBULA_PARAMETER_LIMITS.particleCount.min - 1),
    RangeError,
  )
  assert.throws(
    () =>
      validateNebulaParameters({
        ...DEFAULT_NEBULA_PARAMETERS,
        turbulence: Number.NaN,
      }),
    RangeError,
  )
  assert.throws(
    () => new NebulaSimulation({ ...generateNebula(1, 2_000), positions: new Float32Array(2) }),
    RangeError,
  )
})
