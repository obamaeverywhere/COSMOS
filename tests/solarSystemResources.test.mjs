import assert from 'node:assert/strict'
import test from 'node:test'

const { disposeSolarSystemResources } = await import(
  process.env.COSMOS_SOLAR_RESOURCES_MODULE
)

test('scene cleanup disposes shared geometry, material textures, and orbit resources', () => {
  const disposed = []
  const resource = (name) => ({ dispose: () => disposed.push(name) })
  const geometry = resource('sphere')
  const material = { ...resource('planet-material'), map: resource('planet-map') }
  const sunMaterial = resource('sun-material')
  const orbitGeometry = resource('orbit-geometry')
  const orbitMaterial = resource('orbit-material')

  disposeSolarSystemResources(
    geometry,
    [material, sunMaterial],
    [{ geometry: orbitGeometry, material: orbitMaterial }],
  )

  assert.deepEqual(disposed, [
    'sphere',
    'planet-map',
    'planet-material',
    'sun-material',
    'orbit-geometry',
    'orbit-material',
  ])
})
