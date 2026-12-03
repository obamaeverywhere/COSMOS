import assert from 'node:assert/strict'
import test from 'node:test'

const { disposeNebulaResources } = await import(
  process.env.COSMOS_NEBULA_RESOURCES_MODULE
)

test('scene cleanup disposes each owned geometry and material once', () => {
  const disposed = []
  const resources = ['cloud', 'dust', 'stars', 'shader', 'dust-material'].map(
    (name) => ({
      dispose() {
        disposed.push(name)
      },
    }),
  )
  disposeNebulaResources(resources)
  assert.deepEqual(disposed, [
    'cloud',
    'dust',
    'stars',
    'shader',
    'dust-material',
  ])
})
