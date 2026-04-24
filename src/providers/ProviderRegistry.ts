import type { NodeKind } from "@/types/node";
import type { ProviderId } from "@/types/apiKey";
import type { ModelDescriptor, ProviderAdapter } from "./ProviderAdapter";

const registry = new Map<ProviderId, ProviderAdapter>();

export function registerAdapter(adapter: ProviderAdapter): void {
  registry.set(adapter.id, adapter);
}

export function getAdapter(id: ProviderId): ProviderAdapter | undefined {
  return registry.get(id);
}

export function listAdapters(): ProviderAdapter[] {
  return Array.from(registry.values());
}

/** Returns every (provider, model) pair that supports the given node kind. */
export function modelsForKind(kind: NodeKind): { provider: ProviderId; model: ModelDescriptor }[] {
  const out: { provider: ProviderId; model: ModelDescriptor }[] = [];
  for (const a of registry.values()) {
    if (!a.capabilities.includes(kind)) continue;
    for (const m of a.models) {
      if (m.capabilities.includes(kind) && m.available !== false) {
        out.push({ provider: a.id, model: m });
      }
    }
  }
  return out;
}

export function _resetRegistryForTests(): void {
  registry.clear();
}
