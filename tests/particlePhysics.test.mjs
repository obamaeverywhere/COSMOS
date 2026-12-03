import assert from 'node:assert/strict'
import test from 'node:test'

const { ParticlePhysics } = await import(process.env.COSMOS_PHYSICS_MODULE)

function createSystem(position = [1, 0, 0], options = {}) {
  const positions = new Float32Array(position)
  return new ParticlePhysics(positions, options)
}

test('attraction moves a particle toward its field center', () => {
  const system = createSystem()
  const before = system.positions[0]
  system.step(
    1 / 60,
    [{
      active: true,
      mode: 'attract',
      x: 0,
      y: 0,
      z: 0,
      radius: 2,
      strength: 8,
      swirl: 0,
    }],
    0,
  )

  assert.ok(system.positions[0] < before)
})

test('repulsion pushes a particle away from its field center', () => {
  const system = createSystem()
  const before = system.positions[0]
  system.step(
    1 / 60,
    [{
      active: true,
      mode: 'repel',
      x: 0,
      y: 0,
      z: 0,
      radius: 2,
      strength: 8,
      swirl: 0,
    }],
    0,
  )

  assert.ok(system.positions[0] > before)
})

test('shockwave moves particles outward when its shell passes', () => {
  const system = createSystem(
    [1, 0, 0],
    { restorationStrength: 0, gravityStrength: 0, damping: 0 },
  )
  system.triggerShockwave({
    x: 0,
    y: 0,
    z: 0,
    strength: 12,
    speed: 2,
    thickness: 0.5,
  })

  for (let frame = 0; frame < 60; frame += 1) {
    system.step(1 / 60, [], 0)
  }

  assert.ok(system.positions[0] > 1)
  assert.ok(system.shockwaveRadius > 1)
})

test('expansion and contraction move the orbital radius smoothly', () => {
  const expanding = createSystem([1, 0, 0])
  for (let frame = 0; frame < 120; frame += 1) {
    expanding.step(1 / 60, [], 1)
  }
  const expandedRadius = Math.hypot(
    expanding.positions[0],
    expanding.positions[2],
  )

  const contracting = createSystem([1, 0, 0])
  for (let frame = 0; frame < 120; frame += 1) {
    contracting.step(1 / 60, [], -1)
  }
  const contractedRadius = Math.hypot(
    contracting.positions[0],
    contracting.positions[2],
  )

  assert.ok(expandedRadius > 1.05)
  assert.ok(contractedRadius < 0.95)
})

test('uninterrupted orbital motion keeps particles near their original radius', () => {
  const system = createSystem([1, 0, 0])
  for (let frame = 0; frame < 600; frame += 1) {
    system.step(1 / 60, [], 0)
  }

  const radius = Math.hypot(system.positions[0], system.positions[2])
  assert.ok(Math.abs(radius - 1) < 0.05)
})

test('restoring force and damping keep a displaced particle bounded', () => {
  const system = createSystem([1, 0, 0], { maxSpeed: 2 })
  system.step(
    1 / 60,
    [{
      active: true,
      mode: 'repel',
      x: 0,
      y: 0,
      z: 0,
      radius: 3,
      strength: 40,
      swirl: 2,
    }],
    1,
  )

  for (let frame = 0; frame < 1200; frame += 1) {
    system.step(1 / 60, [], 0)
  }

  const radius = Math.hypot(system.positions[0], system.positions[2])
  assert.ok(Number.isFinite(radius))
  assert.ok(radius < 10)

  system.reset()
  assert.deepEqual([...system.positions], [1, 0, 0])
  assert.deepEqual([...system.velocities], [0, 0, 0])
})

test('72k-particle simulation stays finite and reports step cost', (context) => {
  const count = 72_000
  const positions = new Float32Array(count * 3)
  for (let particle = 0; particle < count; particle += 1) {
    const offset = particle * 3
    const angle = particle * 0.618
    const radius = 0.1 + (particle % 530) / 100
    positions[offset] = Math.cos(angle) * radius
    positions[offset + 1] = 0
    positions[offset + 2] = Math.sin(angle) * radius
  }

  const system = new ParticlePhysics(positions)
  const fields = [
    {
      active: true,
      mode: 'attract',
      x: -1,
      y: 0,
      z: 0,
      radius: 2,
      strength: 18,
      swirl: 3,
    },
    {
      active: true,
      mode: 'repel',
      x: 1,
      y: 0,
      z: 0,
      radius: 2.6,
      strength: 13,
      swirl: 0,
    },
  ]

  for (let frame = 0; frame < 30; frame += 1) {
    system.step(1 / 60, fields, 0)
  }
  const start = performance.now()
  for (let frame = 0; frame < 90; frame += 1) {
    system.step(1 / 60, fields, 0)
  }
  const millisecondsPerStep = (performance.now() - start) / 90

  assert.ok(system.positions.every(Number.isFinite))
  context.diagnostic(
    `72k particles with two fields: ${millisecondsPerStep.toFixed(2)} ms/step in this Node runtime`,
  )
})

test('invalid particle buffers and shockwave settings are rejected', () => {
  assert.throws(() => new ParticlePhysics(new Float32Array(2)), RangeError)
  assert.throws(
    () => createSystem().triggerShockwave({
      x: 0,
      y: 0,
      z: 0,
      strength: 1,
      speed: 0,
      thickness: 1,
    }),
    RangeError,
  )
})
