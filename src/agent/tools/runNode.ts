import type { AgentTool, ToolExecuteResult } from "./types";
import { useStore } from "@/state/store";
import { engine } from "@/exec/ExecutionEngine";

export const runNodeTool: AgentTool = {
  def: {
    name: "run_node",
    description:
      "Execute a single node (and any stale ancestors it depends on). Returns quickly with the run id; use wait_for to block on completion, or continue the conversation while it runs.",
    input_schema: {
      type: "object",
      properties: { nodeId: { type: "string" } },
      required: ["nodeId"],
      additionalProperties: false,
    },
  },
  async execute(input: unknown): Promise<ToolExecuteResult> {
    const { nodeId } = input as { nodeId: string };
    const exists = useStore.getState().nodes.some((n) => n.id === nodeId);
    if (!exists) return { content: `No node with id ${nodeId}`, isError: true };
    // Fire and forget — the agent can await via wait_for.
    void engine.run({ nodeIds: [nodeId], reason: "agent" });
    return {
      content: JSON.stringify({ nodeId, status: "started" }),
      isError: false,
      awaitRun: [nodeId],
    };
  },
};

export const runAllTool: AgentTool = {
  def: {
    name: "run_all",
    description: "Execute every runnable node on the canvas in dependency order. Returns immediately; use wait_for to block.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  async execute(): Promise<ToolExecuteResult> {
    const ids = useStore.getState().nodes.map((n) => n.id);
    void engine.run({ nodeIds: [], reason: "agent" });
    return {
      content: JSON.stringify({ status: "started", nodeCount: ids.length }),
      isError: false,
      awaitRun: ids,
    };
  },
};
