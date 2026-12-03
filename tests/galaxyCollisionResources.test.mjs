import assert from 'node:assert/strict'
import test from 'node:test'

const { disposeCollisionResources } = await import(
  process.env.COSMOS_COLLISION_RESOURCES_MODULE
)

test('scene cleanup disposes each owned geometry and material resource', () => {
  let disposed = 0
  const resources = Array.from({ length: 6 }, () => ({
    dispose() {
      disposed += 1
    },
  }))

  disposeCollisionResources(resources)

  assert.equal(disposed, resources.length)
})
