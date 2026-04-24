import type { AgentTool } from "./types";
import { useStore } from "@/state/store";

export const waitForTool: AgentTool = {
  def: {
    name: "wait_for",
    description:
      "Block until the given nodes finish running (success, error, or cancelled). Returns each node's final status.",
    input_schema: {
      type: "object",
      properties: {
        nodeIds: { type: "array", items: { type: "string" }, minItems: 1 },
        timeoutMs: { type: "integer", minimum: 1000, maximum: 600_000, description: "Defaults to 300000 (5 minutes)." },
      },
      required: ["nodeIds"],
      additionalProperties: false,
    },
  },
  async execute(input: unknown, ctx): Promise<{ content: string; isError: boolean }> {
    const { nodeIds, timeoutMs } = input as { nodeIds: string[]; timeoutMs?: number };
    const deadline = Date.now() + Math.min(timeoutMs ?? 300_000, 600_000);
    const remaining = new Set(nodeIds);
    const final: Record<string, { state: string; message?: string }> = {};

    while (remaining.size > 0) {
      if (ctx.signal.aborted) return { content: "aborted", isError: true };
      if (Date.now() > deadline) {
        for (const id of remaining) final[id] = { state: "timeout" };
        break;
      }
      const nodes = useStore.getState().nodes;
      for (const id of Array.from(remaining)) {
        const node = nodes.find((n) => n.id === id);
        if (!node) { final[id] = { state: "missing" }; remaining.delete(id); continue; }
        const st = node.status.state;
        if (st === "success" || st === "cancelled") {
          final[id] = { state: st };
          remaining.delete(id);
        } else if (st === "error") {
          final[id] = { state: "error", message: node.status.message };
          remaining.delete(id);
        }
      }
      if (remaining.size > 0) await wait(300, ctx.signal);
    }
    return { content: JSON.stringify(final), isError: false };
  },
};

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("aborted", "AbortError")); }, { once: true });
  });
}
