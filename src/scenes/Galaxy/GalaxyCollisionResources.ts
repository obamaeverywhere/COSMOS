type DisposableResource = {
  dispose: () => void
}

export function disposeCollisionResources(
  resources: readonly DisposableResource[],
) {
  for (const resource of resources) resource.dispose()
}
