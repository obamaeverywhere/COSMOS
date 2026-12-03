type DisposableResource = {
  dispose: () => void
}

export function disposeBlackHoleResources(
  resources: readonly DisposableResource[],
) {
  for (const resource of resources) resource.dispose()
}
