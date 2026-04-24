import type { NodeKind } from "@/types/node";
import type { ProviderId } from "@/types/apiKey";

/** A chunk emitted during a node's execution; forwarded to the UI for streaming feedback. */
export type NodeChunk =
  | { type: "text-delta"; text: string }
  | { type: "image-partial"; blob: Blob; final: boolean }
  | { type: "video-progress"; pct: number }
  | { type: "log"; level: "info" | "warn"; message: string };

/** Metadata an adapter can attach when saving a generated asset. */
export interface SaveAssetMeta {
  mime?: string;
  width?: number;
  height?: number;
  durationMs?: number;
}

/** Runtime context passed to every adapter.run() call. */
export interface AdapterContext {
  apiKey: string;
  /** Optional proxy URL (used by Replicate). */
  proxyUrl?: string;
  /** Project id — used when persisting new assets so they're scoped to the right project. */
  projectId: string;
  signal: AbortSignal;
  onChunk: (chunk: NodeChunk) => void;
  /** Load an upstream asset's binary content by id. Returns null if missing. */
  loadAsset: (assetId: string) => Promise<Blob | null>;
  /** Persist a blob as a new asset and return its id. */
  saveAsset: (blob: Blob, meta?: SaveAssetMeta) => Promise<string>;
}

/** UI-friendly description of a model supported by an adapter. */
export interface ModelDescriptor {
  id: string;
  label: string;
  /** Which node kinds this model can be used with. */
  capabilities: NodeKind[];
  contextWindow?: number;
  description?: string;
  /** Mark for later M's — some models may be "soon" in v1. */
  available?: boolean;
}

/** Inputs already resolved from upstream nodes, keyed by this node's port id. */
export type ResolvedInputs = Record<string, unknown>;

/** A single adapter implements every model/node-kind combo for one provider. */
export interface ProviderAdapter {
  id: ProviderId;
  /** Which node kinds this provider's adapter handles. */
  capabilities: NodeKind[];
  models: ModelDescriptor[];
  /**
   * Execute a node. The adapter must:
   *  - respect `ctx.signal` for cancellation (throw AbortError on abort).
   *  - push partial results through `ctx.onChunk` during streaming.
   *  - return the final output (string for text, assetId[] for image, etc).
   */
  run(
    kind: NodeKind,
    params: Record<string, unknown>,
    input: ResolvedInputs,
    ctx: AdapterContext,
  ): Promise<unknown>;
}

/** Thrown when an adapter rejects a param/input combination (400-ish). */
export class AdapterValidationError extends Error {
  override name = "AdapterValidationError";
}

/** Thrown when an operation should not be retried (400, 401, 403, content policy). */
export class AdapterNonRetryableError extends Error {
  override name = "AdapterNonRetryableError";
  constructor(message: string, public status?: number) {
    super(message);
  }
}

/** Thrown for retryable failures (429, 5xx, network). */
export class AdapterRetryableError extends Error {
  override name = "AdapterRetryableError";
  constructor(message: string, public status?: number) {
    super(message);
  }
}
