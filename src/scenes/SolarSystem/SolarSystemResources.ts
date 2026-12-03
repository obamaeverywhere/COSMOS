type DisposableResource = {
  dispose: () => void
}

type SolarMaterialResource = DisposableResource & {
  map?: DisposableResource | null
}

type SolarOrbitResource = {
  geometry: DisposableResource
  material: DisposableResource
}

export function disposeSolarSystemResources(
  sphereGeometry: DisposableResource,
  materials: Iterable<SolarMaterialResource>,
  orbitLines: readonly SolarOrbitResource[],
) {
  sphereGeometry.dispose()
  for (const material of materials) {
    material.map?.dispose()
    material.dispose()
  }
  for (const line of orbitLines) {
    line.geometry.dispose()
    line.material.dispose()
  }
}
