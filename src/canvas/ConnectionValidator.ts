import type { MoraNode, Port, PortKind } from "@/types/node";
import type { MoraEdge } from "@/types/edge";

export interface ConnectionAttempt {
  sourceNodeId: string;
  sourcePortId: string;
  targetNodeId: string;
  targetPortId: string;
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: string };

/** Returns true iff a source port of `srcKind` can flow into a target port of `tgtKind`. */
export function isCompatible(srcKind: PortKind, tgtKind: PortKind): boolean {
  if (srcKind === tgtKind) return true;
  if (tgtKind === "any") return true;
  if (srcKind === "any") return true; // permissive — let runtime validate concrete types
  return false;
}

export function findPort(node: MoraNode, portId: string, side: "in" | "out"): Port | undefined {
  return (side === "in" ? node.inputs : node.outputs).find((p) => p.id === portId);
}

export function validateConnection(
  attempt: ConnectionAttempt,
  nodes: MoraNode[],
  edges: MoraEdge[],
): ValidationResult {
  if (attempt.sourceNodeId === attempt.targetNodeId) {
    return { ok: false, reason: "A node cannot connect to itself" };
  }
  const src = nodes.find((n) => n.id === attempt.sourceNodeId);
  const tgt = nodes.find((n) => n.id === attempt.targetNodeId);
  if (!src || !tgt) return { ok: false, reason: "Source or target node not found" };

  const srcPort = findPort(src, attempt.sourcePortId, "out");
  const tgtPort = findPort(tgt, attempt.targetPortId, "in");
  if (!srcPort || !tgtPort) return { ok: false, reason: "Port not found" };

  if (!isCompatible(srcPort.kind, tgtPort.kind)) {
    return { ok: false, reason: `Type mismatch: ${srcPort.kind} → ${tgtPort.kind}` };
  }

  // Single-input ports can only have one inbound edge.
  if (!tgtPort.multi) {
    const existing = edges.some(
      (e) => e.target === attempt.targetNodeId && e.targetPort === attempt.targetPortId,
    );
    if (existing) return { ok: false, reason: "Target port already has a connection" };
  }

  // Detect cycles (BFS over downstream of target — would adding this edge make the source reachable?).
  if (wouldCreateCycle(attempt, edges)) {
    return { ok: false, reason: "Would create a cycle" };
  }

  return { ok: true };
}

function wouldCreateCycle(attempt: ConnectionAttempt, edges: MoraEdge[]): boolean {
  // Walk forward from target; if we ever reach source, the new edge would close a cycle.
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    const list = adj.get(e.source) ?? [];
    list.push(e.target);
    adj.set(e.source, list);
  }
  const stack: string[] = [attempt.targetNodeId];
  const seen = new Set<string>();
  while (stack.length > 0) {
    const cur = stack.pop();
    if (cur === undefined) break;
    if (cur === attempt.sourceNodeId) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    const next = adj.get(cur);
    if (next) stack.push(...next);
  }
  return false;
}

export const PORT_COLOR: Record<PortKind, string> = {
  text: "var(--color-mora-port-text)",
  image: "var(--color-mora-port-image)",
  video: "var(--color-mora-port-video)",
  json: "var(--color-mora-port-json)",
  any: "var(--color-mora-port-any)",
};
