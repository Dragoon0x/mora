import type { MoraNode } from "@/types/node";
import type { MoraEdge } from "@/types/edge";

export type TopoResult =
  | { ok: true; order: MoraNode[] }
  | { ok: false; reason: "cycle"; offendingEdgeIds: string[] };

/**
 * Kahn's algorithm. Returns nodes in dependency order (upstream before downstream).
 * If a cycle exists, returns the edge ids still pending after the sweep.
 */
export function topoSort(nodes: MoraNode[], edges: MoraEdge[]): TopoResult {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  const edgeLookup = new Map<string, string>(); // `src->tgt` → edge id
  for (const n of nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of edges) {
    if (!inDegree.has(e.source) || !inDegree.has(e.target)) continue;
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    const list = adj.get(e.source);
    if (list) list.push(e.target);
    edgeLookup.set(`${e.source}->${e.target}`, e.id);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree) if (deg === 0) queue.push(id);

  const order: MoraNode[] = [];
  while (queue.length > 0) {
    const id = queue.shift();
    if (id === undefined) break;
    const node = byId.get(id);
    if (node) order.push(node);
    for (const next of adj.get(id) ?? []) {
      const d = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, d);
      if (d === 0) queue.push(next);
    }
  }

  if (order.length !== nodes.length) {
    const offending: string[] = [];
    for (const [src, ins] of inDegree) {
      if (ins <= 0) continue;
      for (const [key, edgeId] of edgeLookup) {
        if (key.endsWith(`->${src}`) && !offending.includes(edgeId)) offending.push(edgeId);
      }
    }
    return { ok: false, reason: "cycle", offendingEdgeIds: offending };
  }
  return { ok: true, order };
}

/**
 * Compute the transitive ancestor set of the given node ids. Returns ids in no particular order;
 * pass them back through topoSort for execution order.
 */
export function ancestorsOf(nodeIds: string[], edges: MoraEdge[]): Set<string> {
  const parents = new Map<string, string[]>();
  for (const e of edges) {
    const list = parents.get(e.target) ?? [];
    list.push(e.source);
    parents.set(e.target, list);
  }
  const result = new Set<string>(nodeIds);
  const stack = [...nodeIds];
  while (stack.length > 0) {
    const id = stack.pop();
    if (id === undefined) break;
    for (const p of parents.get(id) ?? []) {
      if (!result.has(p)) {
        result.add(p);
        stack.push(p);
      }
    }
  }
  return result;
}
