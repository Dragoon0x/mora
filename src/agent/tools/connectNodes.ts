import type { AgentTool } from "./types";
import { useStore } from "@/state/store";
import { validateConnection } from "@/canvas/ConnectionValidator";
import { newEdgeId } from "@/lib/id";

export const connectNodesTool: AgentTool = {
  def: {
    name: "connect_nodes",
    description:
      "Create an edge from the output port of one node to the input port of another. Port ids come from create_node results or read_canvas. The connection is rejected if the port types are incompatible or it would create a cycle.",
    input_schema: {
      type: "object",
      properties: {
        source: { type: "string", description: "Source node id" },
        sourcePort: { type: "string", description: "Port id on the source (must be an output port)" },
        target: { type: "string", description: "Target node id" },
        targetPort: { type: "string", description: "Port id on the target (must be an input port)" },
      },
      required: ["source", "sourcePort", "target", "targetPort"],
      additionalProperties: false,
    },
  },
  async execute(input: unknown): Promise<{ content: string; isError: boolean }> {
    const { source, sourcePort, target, targetPort } = input as {
      source: string; sourcePort: string; target: string; targetPort: string;
    };
    const state = useStore.getState();
    const check = validateConnection(
      { sourceNodeId: source, sourcePortId: sourcePort, targetNodeId: target, targetPortId: targetPort },
      state.nodes, state.edges,
    );
    if (!check.ok) return { content: check.reason, isError: true };
    const id = newEdgeId();
    state.addEdge({ id, source, sourcePort, target, targetPort });
    return { content: JSON.stringify({ edgeId: id }), isError: false };
  },
};
