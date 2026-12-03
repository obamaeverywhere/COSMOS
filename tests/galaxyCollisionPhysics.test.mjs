import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import test from 'node:test'

const {
  COLLISION_PARTICLE_COUNTS,
  DEFAULT_COLLISION_SETTINGS,
  GalaxyCollisionPhysics,
  createGalaxyCollisionDefinitions,
} = await import(process.env.COSMOS_COLLISION_MODULE)

function createSimulation(settings = DEFAULT_COLLISION_SETTINGS, counts = { A: 160, B: 96 }, options = {}) {
  const definitions = createGalaxyCollisionDefinitions(settings, counts)
  return {
    definitions,
    simulation: new GalaxyCollisionPhysics(definitions, options),
  }
}

function advance(simulation, settings, frames, paused = false) {
  for (let frame = 0; frame < frames; frame += 1) {
    simulation.step(1 / 60, settings, 1, paused)
  }
}

function assertFiniteBody(body) {
  for (const array of [body.generated.positions, body.velocities]) {
    for (const value of array) assert.ok(Number.isFinite(value))
  }
}

test('two independently generated galaxies honor mass, count, position and velocity inputs', () => {
  const settings = {
    ...DEFAULT_COLLISION_SETTINGS,
    massA: 1.6,
    massB: 0.6,
    initialSeparation: 8,
    relativeVelocity: 0.8,
  }
  const { simulation } = createSimulation(settings, { A: 128, B: 64 })
  const [a, b] = simulation.bodies

  assert.equal(a.generated.positions.length, 128 * 3)
  assert.equal(b.generated.positions.length, 64 * 3)
  assert.equal(a.definition.relativeMass, 1.6)
  assert.equal(b.definition.relativeMass, 0.6)
  assert.notEqual(a.definition.generation.seed, b.definition.generation.seed)
  assert.ok(Math.abs(simulation.separation - settings.initialSeparation) < 1e-6)
  assert.ok(Math.abs(a.center.x * settings.massA + b.center.x * settings.massB) < 1e-6)
  assert.ok(a.velocity.x > 0)
  assert.ok(b.velocity.x < 0)
  assert.ok(Math.abs(Math.hypot(b.velocity.x - a.velocity.x, b.velocity.z - a.velocity.z) - 0.8) < 1e-6)
  assert.notEqual(a.definition.rotationSpeed, b.definition.rotationSpeed)
})

test('softened mutual gravity draws both galaxy centers together', () => {
  const settings = {
    ...DEFAULT_COLLISION_SETTINGS,
    initialSeparation: 8,
    relativeVelocity: 0,
    orbitalAngle: 0,
  }
  const { simulation } = createSimulation(settings, undefined, {
    dynamicalFriction: 0,
  })
  const initialSeparation = simulation.separation

  advance(simulation, settings, 90)

  assert.ok(simulation.separation < initialSeparation)
})

test('changing one galaxy mass changes the other core acceleration', () => {
  const light = {
    ...DEFAULT_COLLISION_SETTINGS,
    massA: 1,
    massB: 0.4,
    relativeVelocity: 0,
  }
  const heavy = { ...light, massB: 2 }
  const lightSimulation = createSimulation(light).simulation
  const heavySimulation = createSimulation(heavy).simulation

  advance(lightSimulation, light, 1)
  advance(heavySimulation, heavy, 1)

  assert.ok(heavySimulation.bodies[0].velocity.x > lightSimulation.bodies[0].velocity.x)
})

test('close encounters deform particle distributions through tidal gravity', () => {
  const settings = {
    ...DEFAULT_COLLISION_SETTINGS,
    initialSeparation: 4.5,
    relativeVelocity: 0,
    orbitalAngle: 0,
  }
  const { simulation } = createSimulation(settings, { A: 256, B: 192 })
  const initial = simulation.bodies[0].originalPositions.slice()

  advance(simulation, settings, 90)

  const body = simulation.bodies[0]
  let displacement = 0
  for (let index = 0; index < body.generated.positions.length; index += 3) {
    displacement += Math.abs(body.generated.positions[index] - initial[index])
  }
  assert.ok(displacement > 0.01)
  assert.ok(body.generated.tidalStress.some((value) => value > 0))
})

test('supported settings remain numerically bounded over an extended run', () => {
  const settings = {
    ...DEFAULT_COLLISION_SETTINGS,
    massA: 2,
    massB: 0.4,
    initialSeparation: 5,
    relativeVelocity: 1.5,
    orbitalAngle: 45,
  }
  const { simulation } = createSimulation(settings, { A: 300, B: 260 })

  advance(simulation, settings, 60 * 15)

  for (const body of simulation.bodies) {
    assertFiniteBody(body)
    assert.ok(Math.hypot(body.velocity.x, body.velocity.z) <= 3 + 1e-6)
    assert.ok(Math.abs(body.center.x) < 100)
    assert.ok(Math.abs(body.center.z) < 100)
    for (let offset = 0; offset < body.generated.positions.length; offset += 3) {
      assert.ok(Math.abs(body.generated.positions[offset]) < 100)
      assert.ok(Math.abs(body.generated.positions[offset + 1]) < 100)
      assert.ok(Math.abs(body.generated.positions[offset + 2]) < 100)
      assert.ok(
        Math.hypot(
          body.velocities[offset],
          body.velocities[offset + 1],
          body.velocities[offset + 2],
        ) <=
          simulation.options.maximumParticleSpeed + 1e-6,
      )
    }
  }
})

test('reset restores seeded particle state, center conditions, and clears gravity pulse', () => {
  const { definitions, simulation } = createSimulation()
  const before = simulation.bodies.map((body) => ({
    positions: body.generated.positions.slice(),
    center: { ...body.center },
    velocity: { ...body.velocity },
  }))

  simulation.triggerGravityPulse()
  advance(simulation, DEFAULT_COLLISION_SETTINGS, 60)
  assert.notDeepEqual(simulation.bodies[0].generated.positions, before[0].positions)
  simulation.reset(definitions)

  simulation.bodies.forEach((body, index) => {
    assert.deepEqual(body.generated.positions, before[index].positions)
    assert.deepEqual(body.center, before[index].center)
    assert.deepEqual(body.velocity, before[index].velocity)
    assert.ok(body.generated.tidalStress.every((value) => value === 0))
  })
  assert.equal(simulation.gravityPulseStrength, 0)
})

test('paused simulations do not advance and resume from the same state', () => {
  const { simulation } = createSimulation()
  const initialPositions = simulation.bodies[0].generated.positions.slice()
  const initialCenter = { ...simulation.bodies[0].center }

  advance(simulation, DEFAULT_COLLISION_SETTINGS, 60, true)
  assert.deepEqual(simulation.bodies[0].generated.positions, initialPositions)
  assert.deepEqual(simulation.bodies[0].center, initialCenter)

  advance(simulation, DEFAULT_COLLISION_SETTINGS, 2)
  assert.notDeepEqual(simulation.bodies[0].generated.positions, initialPositions)
})

test('simulation speed scales fixed-step advancement exactly once', () => {
  const normal = createSimulation().simulation
  const doubleSpeed = createSimulation().simulation

  assert.equal(normal.step(1 / 60, DEFAULT_COLLISION_SETTINGS, 1, false), 2)
  assert.equal(
    doubleSpeed.step(1 / 60, DEFAULT_COLLISION_SETTINGS, 2, false),
    4,
  )
})

test('hand adjustments are bounded and merger indicators track the simulated distance', () => {
  const { simulation } = createSimulation()
  simulation.adjustSeparation(1000)
  assert.ok(simulation.separation <= 20 + 1e-6)
  simulation.adjustSeparation(-1000)
  assert.ok(simulation.separation >= 3.5 - 1e-6)
  assert.ok(simulation.encounterStrength >= 0 && simulation.encounterStrength <= 1)
  assert.ok(simulation.mergerProgress >= 0 && simulation.mergerProgress <= 1)
})

test('collision particle-count benchmark (diagnostic, no FPS claim)', () => {
  const rows = []
  const counts = [
    { A: 4_000, B: 4_000 },
    { A: 7_000, B: 5_000 },
    { A: 7_000, B: 7_000 },
    { A: 10_000, B: 10_000 },
  ]
  for (const particleCounts of counts) {
    const samples = []
    for (let trial = 0; trial < 3; trial += 1) {
      const settings = DEFAULT_COLLISION_SETTINGS
      const { simulation } = createSimulation(settings, particleCounts)
      advance(simulation, settings, 8)
      const start = performance.now()
      advance(simulation, settings, 30)
      samples.push((performance.now() - start) / 30)
    }
    samples.sort((left, right) => left - right)
    rows.push({
      particlesA: particleCounts.A,
      particlesB: particleCounts.B,
      medianMillisecondsPerFrame: samples[1],
    })
  }
  console.log('Collision physics benchmark:', JSON.stringify(rows))
  assert.equal(COLLISION_PARTICLE_COUNTS.A + COLLISION_PARTICLE_COUNTS.B, 12_000)
})
