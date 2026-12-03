import assert from 'node:assert/strict'
import test from 'node:test'

const { disposeBlackHoleResources } = await import(
  process.env.COSMOS_BLACK_HOLE_RESOURCES_MODULE
)

test('scene cleanup disposes every owned geometry and material exactly once', () => {
  const disposed = []
  const resources = ['disk', 'horizon', 'stars', 'jets', 'trajectory'].map(
    (name) => ({
      dispose() {
        disposed.push(name)
      },
    }),
  )

  disposeBlackHoleResources(resources)

  assert.deepEqual(disposed, ['disk', 'horizon', 'stars', 'jets', 'trajectory'])
})
