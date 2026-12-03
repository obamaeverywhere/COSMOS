export function disposeNebulaResources(
  resources: readonly { dispose: () => void }[],
) {
  for (const resource of resources) resource.dispose()
}
