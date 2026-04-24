/** Per-node AbortControllers so single nodes or whole runs can be cancelled. */
const controllers = new Map<string, AbortController>();

export function registerController(nodeId: string, controller: AbortController): void {
  // If a previous run is lingering, abort it first.
  controllers.get(nodeId)?.abort();
  controllers.set(nodeId, controller);
}

export function abortNode(nodeId: string): void {
  controllers.get(nodeId)?.abort();
}

export function abortAll(): void {
  for (const c of controllers.values()) c.abort();
  controllers.clear();
}

export function releaseController(nodeId: string): void {
  controllers.delete(nodeId);
}

export function isRunning(nodeId: string): boolean {
  return controllers.has(nodeId);
}

export function _resetControllersForTests(): void {
  controllers.clear();
}
