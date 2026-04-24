import PQueue from "p-queue";
import type { MoraNode } from "@/types/node";
import type { MoraEdge } from "@/types/edge";
import type { ProviderId } from "@/types/apiKey";
import type { RunRequest, RunResult } from "@/types/execution";
import { useStore } from "@/state/store";
import { loadApiKey, listKeyMeta } from "@/crypto/keyManager";
import { topoSort, ancestorsOf } from "./topoSort";
import { isExecutable } from "./inputResolver";
import { runOne } from "./nodeRunner";
import { abortAll, abortNode, registerController, releaseController } from "./cancellation";
import { newAssetId } from "@/lib/id";
import { log } from "@/lib/logger";

interface EngineOptions {
  concurrency?: number;
}

/** Module-scoped engine (one per tab). */
class EngineImpl {
  private readonly queue: PQueue;

  constructor(opts: EngineOptions = {}) {
    this.queue = new PQueue({ concurrency: opts.concurrency ?? 50 });
  }

  /** Run the given node ids (plus their transitive ancestors). If empty, runs all executable nodes. */
  async run(request: RunRequest): Promise<RunResult> {
    const state = useStore.getState();
    const nodes: MoraNode[] = state.nodes;
    const edges: MoraEdge[] = state.edges;

    const runId = `r_${newAssetId()}`;
    const startedAt = Date.now();

    // Decide target set.
    const targets =
      request.nodeIds.length === 0
        ? new Set(nodes.filter((n) => isExecutable(n.kind)).map((n) => n.id))
        : ancestorsOf(request.nodeIds, edges);

    // Topo-sort the target subgraph (plus any edges internal to it).
    const targetNodes = nodes.filter((n) => targets.has(n.id));
    const targetEdges = edges.filter((e) => targets.has(e.source) && targets.has(e.target));
    const sorted = topoSort(targetNodes, targetEdges);
    if (!sorted.ok) {
      log.scope("exec").error("cycle detected", sorted.offendingEdgeIds);
      return {
        runId,
        succeeded: [],
        failed: [{ nodeId: "", message: "Graph has a cycle — remove the loop and try again." }],
        cancelled: [],
        startedAt,
        finishedAt: Date.now(),
      };
    }

    const parentsOf = new Map<string, string[]>();
    for (const e of targetEdges) {
      const list = parentsOf.get(e.target) ?? [];
      list.push(e.source);
      parentsOf.set(e.target, list);
    }

    // Build promise DAG.
    const results = new Map<string, Promise<{ status: "success" | "error" | "cancelled"; message?: string }>>();
    for (const node of sorted.order) {
      const depIds = parentsOf.get(node.id) ?? [];
      const promise = Promise.all(depIds.map((id) => results.get(id) ?? Promise.resolve({ status: "success" as const })))
        .then(async (parentResults) => {
          const anyFailed = parentResults.some((r) => r.status !== "success");
          if (anyFailed) {
            useStore.getState().updateNode(node.id, { status: { state: "cancelled" } });
            return { status: "cancelled" as const };
          }
          const controller = new AbortController();
          registerController(node.id, controller);
          try {
            const result = await this.queue.add(async () => {
              const r = await runOne(node.id, {
                getApiKey: (p: ProviderId) => loadApiKey(p),
                getProxyUrl: (p: ProviderId) => getProxyUrl(p),
              }, controller.signal);
              const out: { status: "success" | "error" | "cancelled"; message?: string } = { status: r.status };
              if (r.message !== undefined) out.message = r.message;
              return out;
            });
            return result;
          } finally {
            releaseController(node.id);
          }
        });
      results.set(node.id, promise);
    }

    const settled = await Promise.all(
      Array.from(results.entries()).map(async ([id, p]) => ({ id, res: await p })),
    );

    const succeeded: string[] = [];
    const failed: { nodeId: string; message: string }[] = [];
    const cancelled: string[] = [];
    for (const { id, res } of settled) {
      if (res.status === "success") succeeded.push(id);
      else if (res.status === "cancelled") cancelled.push(id);
      else failed.push({ nodeId: id, message: res.message ?? "Unknown error" });
    }
    return { runId, succeeded, failed, cancelled, startedAt, finishedAt: Date.now() };
  }

  cancelNode(nodeId: string): void { abortNode(nodeId); }
  cancelAll(): void { abortAll(); this.queue.clear(); }
}

async function getProxyUrl(id: ProviderId): Promise<string | undefined> {
  const metas = await listKeyMeta();
  return metas.find((m) => m.provider === id)?.proxyUrl;
}

/** The shared engine instance. */
export const engine = new EngineImpl();

/** Test hook: fresh engine with custom concurrency for unit tests. */
export function _createEngineForTests(opts?: EngineOptions): EngineImpl {
  return new EngineImpl(opts);
}
