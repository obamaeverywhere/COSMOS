import assert from 'node:assert/strict'
import test from 'node:test'

const {
  DEFAULT_OBSERVATORY_GENERATION,
  generateGalaxyParticles,
} = await import(process.env.COSMOS_GENERATION_MODULE)

test('procedural galaxy generation is deterministic for the same seed', () => {
  const first = generateGalaxyParticles({
    ...DEFAULT_OBSERVATORY_GENERATION,
    particleCount: 128,
  })
  const second = generateGalaxyParticles({
    ...DEFAULT_OBSERVATORY_GENERATION,
    particleCount: 128,
  })

  assert.deepEqual(first.positions, second.positions)
  assert.deepEqual(first.colors, second.colors)
  assert.deepEqual(first.sizes, second.sizes)
  assert.deepEqual(first.tidalStress, second.tidalStress)
})

test('generation parameters produce independent particle layouts and counts', () => {
  const standard = generateGalaxyParticles({
    ...DEFAULT_OBSERVATORY_GENERATION,
    particleCount: 128,
  })
  const alternate = generateGalaxyParticles({
    ...DEFAULT_OBSERVATORY_GENERATION,
    seed: 8901,
    particleCount: 96,
    armCount: 3,
    outerRadius: 2.8,
  })

  assert.equal(standard.positions.length, 128 * 3)
  assert.equal(alternate.positions.length, 96 * 3)
  assert.notDeepEqual(standard.positions.slice(0, 30), alternate.positions.slice(0, 30))
  assert.ok(Math.max(...alternate.positions.map(Math.abs)) < 3.2)
})

test('invalid particle layouts fail rather than silently generating fallback data', () => {
  assert.throws(
    () =>
      generateGalaxyParticles({
        ...DEFAULT_OBSERVATORY_GENERATION,
        particleCount: 0,
      }),
    RangeError,
  )
})
