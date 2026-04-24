import type { AgentTool } from "./types";
import { useStore } from "@/state/store";

export const setNodeParamTool: AgentTool = {
  def: {
    name: "set_node_param",
    description:
      "Update a node's params by shallow-merging the provided patch. Common patches: set a model, provider, prompt text, size, temperature, etc. To fully replace params, pass the whole params object.",
    input_schema: {
      type: "object",
      properties: {
        nodeId: { type: "string" },
        patch: { type: "object", description: "Partial params object to merge." },
      },
      required: ["nodeId", "patch"],
      additionalProperties: false,
    },
  },
  async execute(input: unknown): Promise<{ content: string; isError: boolean }> {
    const { nodeId, patch } = input as { nodeId: string; patch: Record<string, unknown> };
    const state = useStore.getState();
    const node = state.nodes.find((n) => n.id === nodeId);
    if (!node) return { content: `No node with id ${nodeId}`, isError: true };
    state.updateNodeParams(nodeId, patch);
    return { content: JSON.stringify({ nodeId, patched: Object.keys(patch) }), isError: false };
  },
};
