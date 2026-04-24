import type { AgentTool } from "./types";
import { useStore } from "@/state/store";

export const deleteNodeTool: AgentTool = {
  def: {
    name: "delete_node",
    description: "Remove a node from the canvas. Any edges touching it are also removed.",
    input_schema: {
      type: "object",
      properties: { nodeId: { type: "string" } },
      required: ["nodeId"],
      additionalProperties: false,
    },
  },
  async execute(input: unknown): Promise<{ content: string; isError: boolean }> {
    const { nodeId } = input as { nodeId: string };
    const state = useStore.getState();
    const exists = state.nodes.some((n) => n.id === nodeId);
    if (!exists) return { content: `No node with id ${nodeId}`, isError: true };
    state.deleteNodes([nodeId]);
    return { content: JSON.stringify({ nodeId, deleted: true }), isError: false };
  },
};

export const deleteEdgeTool: AgentTool = {
  def: {
    name: "delete_edge",
    description: "Remove an edge by id.",
    input_schema: {
      type: "object",
      properties: { edgeId: { type: "string" } },
      required: ["edgeId"],
      additionalProperties: false,
    },
  },
  async execute(input: unknown): Promise<{ content: string; isError: boolean }> {
    const { edgeId } = input as { edgeId: string };
    const state = useStore.getState();
    const exists = state.edges.some((e) => e.id === edgeId);
    if (!exists) return { content: `No edge with id ${edgeId}`, isError: true };
    state.deleteEdges([edgeId]);
    return { content: JSON.stringify({ edgeId, deleted: true }), isError: false };
  },
};
