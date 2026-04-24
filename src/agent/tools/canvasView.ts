import { useStore } from "@/state/store";
import type { MoraNode, NodeStatus } from "@/types/node";
import type { MoraEdge } from "@/types/edge";

const MAX_INLINE_TEXT = 800;

/** Compact canvas view suitable for prompting the model on each turn. */
export interface CanvasSnapshot {
  project: { id: string; name: string; nodeCount: number; edgeCount: number };
  nodes: {
    id: string;
    kind: string;
    position: { x: number; y: number };
    params: Record<string, unknown>;
    inputs: { id: string; kind: string; label: string; multi?: boolean }[];
    outputs: { id: string; kind: string; label: string }[];
    status: string;
    outputPreview: string | null;
    assetCount: number;
  }[];
  edges: {
    id: string;
    source: string;
    sourcePort: string;
    target: string;
    targetPort: string;
  }[];
}

export function describeStatus(status: NodeStatus): string {
  switch (status.state) {
    case "idle": return "idle";
    case "queued": return "queued";
    case "running": return `running${status.progress !== undefined ? ` (${Math.round(status.progress * 100)}%)` : ""}`;
    case "streaming": return "streaming";
    case "success": return "success";
    case "error": return `error: ${status.message}`;
    case "cancelled": return "cancelled";
  }
}

function previewOutput(node: MoraNode): string | null {
  const out: unknown = node.output;
  if (out === undefined || out === null) return null;
  if (typeof out === "string") {
    if (out.startsWith("a_")) return `assetId:${out}`;
    return out.length > MAX_INLINE_TEXT ? `${out.slice(0, MAX_INLINE_TEXT)}…` : out;
  }
  try {
    const s = JSON.stringify(out);
    return s.length > MAX_INLINE_TEXT ? `${s.slice(0, MAX_INLINE_TEXT)}…` : s;
  } catch {
    return "(unserializable output)";
  }
}

function sanitizeParams(params: Record<string, unknown>): Record<string, unknown> {
  // Truncate any very long string params so we don't blow up the context window.
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === "string" && v.length > MAX_INLINE_TEXT) out[k] = `${v.slice(0, MAX_INLINE_TEXT)}…`;
    else out[k] = v;
  }
  return out;
}

export function buildCanvasSnapshot(): CanvasSnapshot {
  const s = useStore.getState();
  const nodes = s.nodes.map((n: MoraNode) => ({
    id: n.id,
    kind: n.kind,
    position: n.position,
    params: sanitizeParams(n.params),
    inputs: n.inputs.map((p) => {
      const out: { id: string; kind: string; label: string; multi?: boolean } = {
        id: p.id, kind: p.kind, label: p.label,
      };
      if (p.multi) out.multi = true;
      return out;
    }),
    outputs: n.outputs.map((p) => ({ id: p.id, kind: p.kind, label: p.label })),
    status: describeStatus(n.status),
    outputPreview: previewOutput(n),
    assetCount: n.assetIds?.length ?? 0,
  }));
  const edges = s.edges.map((e: MoraEdge) => ({
    id: e.id, source: e.source, sourcePort: e.sourcePort,
    target: e.target, targetPort: e.targetPort,
  }));
  return {
    project: {
      id: s.projectId ?? "",
      name: s.name,
      nodeCount: nodes.length,
      edgeCount: edges.length,
    },
    nodes,
    edges,
  };
}
