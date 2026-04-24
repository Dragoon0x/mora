import type { MoraNode, NodeKind, TextPromptNodeParams } from "@/types/node";
import type { MoraEdge } from "@/types/edge";
import type { ResolvedInputs } from "@/providers/ProviderAdapter";

/**
 * A set of node kinds whose "output" is derived live from their params/assets,
 * i.e. they don't need the execution engine to produce a value.
 */
export const PASSIVE_KINDS: ReadonlySet<NodeKind> = new Set<NodeKind>([
  "sticky",
  "text-prompt",
  "file-upload",
  "image-display",
  "group",
]);

/** Executable kinds require a provider adapter run. */
export const EXECUTABLE_KINDS: ReadonlySet<NodeKind> = new Set<NodeKind>([
  "llm-chat",
  "image-gen",
  "image-to-image",
  "video-gen",
]);

export function isExecutable(kind: NodeKind): boolean {
  return EXECUTABLE_KINDS.has(kind);
}

/** Read the "live" output for a node without running it. Used for passive kinds. */
export function deriveOutput(node: MoraNode): unknown {
  switch (node.kind) {
    case "text-prompt":
      return (node.params as unknown as TextPromptNodeParams).text;
    case "file-upload":
      return node.assetIds?.[0];
    case "sticky":
    case "image-display":
    case "group":
      return undefined;
    default:
      return node.output;
  }
}

/**
 * Collect inbound edges' upstream outputs into an object keyed by the target node's port ids.
 * If a port is declared `multi: true`, values are gathered into an array; otherwise the last
 * seen value wins (the UI prevents >1 edge on non-multi ports via ConnectionValidator).
 */
export function resolveInputs(
  target: MoraNode,
  allNodes: MoraNode[],
  allEdges: MoraEdge[],
): ResolvedInputs {
  const byId = new Map(allNodes.map((n) => [n.id, n]));
  const multiPorts = new Set(target.inputs.filter((p) => p.multi === true).map((p) => p.id));
  const out: Record<string, unknown> = {};
  const multiAcc = new Map<string, unknown[]>();

  for (const e of allEdges) {
    if (e.target !== target.id) continue;
    const source = byId.get(e.source);
    if (!source) continue;
    const value = deriveOutput(source);
    if (value === undefined || value === null) continue;
    if (multiPorts.has(e.targetPort)) {
      const arr = multiAcc.get(e.targetPort) ?? [];
      arr.push(value);
      multiAcc.set(e.targetPort, arr);
    } else {
      out[e.targetPort] = value;
    }
  }
  for (const [port, arr] of multiAcc) out[port] = arr;
  return out;
}
