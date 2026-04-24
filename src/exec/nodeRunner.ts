import { useStore } from "@/state/store";
import type { MoraNode } from "@/types/node";
import { isProviderId, type ProviderId } from "@/types/apiKey";
import {
  AdapterNonRetryableError, type AdapterContext, type NodeChunk, type ProviderAdapter, type SaveAssetMeta,
} from "@/providers/ProviderAdapter";
import { deriveOutput, isExecutable, resolveInputs } from "./inputResolver";
import { getAdapter } from "@/providers/ProviderRegistry";
import { withRetry } from "./retryPolicy";
import { log } from "@/lib/logger";
import { loadAssetBlob, persistAsset } from "@/assets/AssetRegistry";

export interface NodeRunResult {
  nodeId: string;
  status: "success" | "error" | "cancelled";
  message?: string;
}

export interface NodeRunDeps {
  /** Resolve a decrypted API key for the given provider. Null if unset. */
  getApiKey: (id: ProviderId) => Promise<string | null>;
  /** Resolve an optional proxy URL for providers that need it (Replicate). */
  getProxyUrl?: (id: ProviderId) => Promise<string | undefined>;
}

/** Runs a single node end-to-end. Updates store status + output. Safe to cancel via signal. */
export async function runOne(
  nodeId: string,
  deps: NodeRunDeps,
  signal: AbortSignal,
): Promise<NodeRunResult> {
  const state = useStore.getState();
  const node = state.nodes.find((n) => n.id === nodeId);
  if (!node) return { nodeId, status: "error", message: "Node not found" };

  if (!isExecutable(node.kind)) {
    // Passive kinds: just flip to success.
    state.updateNode(nodeId, {
      status: { state: "success", finishedAt: Date.now() },
      output: deriveOutput(node),
    });
    return { nodeId, status: "success" };
  }

  const provider = extractProvider(node);
  if (!provider) return failNode(nodeId, "Node has no provider set.");

  const adapter = getAdapter(provider);
  if (!adapter) return failNode(nodeId, `Unknown provider: ${provider}`);

  let keyCheck: string | null;
  try {
    keyCheck = await deps.getApiKey(provider);
  } catch (err) {
    return failNode(nodeId, (err as Error).message);
  }
  if (!keyCheck) {
    return failNode(nodeId, `Add a ${provider} key in Settings first.`);
  }
  const apiKey: string = keyCheck;
  const proxyUrl = deps.getProxyUrl ? await deps.getProxyUrl(provider) : undefined;

  state.updateNode(nodeId, {
    status: { state: "running", startedAt: Date.now() },
    output: undefined,
  });

  const projectId = state.projectId;
  if (!projectId) return failNode(nodeId, "No project loaded.");

  let partial = "";
  let progressPct = 0;
  const savedAssets: string[] = [];
  const onChunk = (chunk: NodeChunk): void => {
    if (chunk.type === "text-delta") {
      partial += chunk.text;
      useStore.getState().updateNode(nodeId, {
        status: { state: "streaming", partial },
      });
    } else if (chunk.type === "video-progress") {
      progressPct = chunk.pct;
      useStore.getState().updateNode(nodeId, {
        status: { state: "running", startedAt: Date.now(), progress: progressPct },
      });
    }
    // image-partial forwarded but not persisted until final
  };

  const saveAsset = async (blob: Blob, meta?: SaveAssetMeta): Promise<string> => {
    const id = await persistAsset(projectId, blob, meta ?? {});
    savedAssets.push(id);
    return id;
  };

  try {
    const output = await withRetry(
      async () => {
        const inputs = resolveInputs(node, useStore.getState().nodes, useStore.getState().edges);
        const ctx: AdapterContext = {
          apiKey,
          projectId,
          signal,
          onChunk,
          loadAsset: loadAssetBlob,
          saveAsset,
          ...(proxyUrl ? { proxyUrl } : {}),
        };
        return runAdapter(adapter, node, inputs, ctx);
      },
      {
        signal,
        onRetry: (attempt, err, delay) => {
          log.scope("exec").info(`retrying ${nodeId} (attempt ${attempt}): ${err.message} in ${delay}ms`);
        },
      },
    );

    useStore.getState().updateNode(nodeId, {
      status: { state: "success", finishedAt: Date.now() },
      output,
      ...(savedAssets.length > 0 ? { assetIds: savedAssets } : {}),
    });
    return { nodeId, status: "success" };
  } catch (err) {
    const e = err as Error;
    if (e instanceof DOMException && e.name === "AbortError") {
      useStore.getState().updateNode(nodeId, { status: { state: "cancelled" } });
      return { nodeId, status: "cancelled" };
    }
    const retryable = !(e instanceof AdapterNonRetryableError);
    useStore.getState().updateNode(nodeId, {
      status: {
        state: "error",
        finishedAt: Date.now(),
        message: e.message || "Unknown error",
        retryable,
      },
    });
    return { nodeId, status: "error", message: e.message };
  }
}

async function runAdapter(
  adapter: ProviderAdapter,
  node: MoraNode,
  inputs: Record<string, unknown>,
  ctx: Parameters<ProviderAdapter["run"]>[3],
): Promise<unknown> {
  return adapter.run(node.kind, node.params, inputs, ctx);
}

function extractProvider(node: MoraNode): ProviderId | null {
  const params: unknown = node.params;
  if (params && typeof params === "object" && "provider" in params) {
    const p = params.provider;
    if (typeof p === "string" && isProviderId(p)) return p;
  }
  return null;
}

function failNode(nodeId: string, message: string): NodeRunResult {
  useStore.getState().updateNode(nodeId, {
    status: { state: "error", finishedAt: Date.now(), message, retryable: false },
  });
  return { nodeId, status: "error", message };
}

