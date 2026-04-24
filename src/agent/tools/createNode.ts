import type { AgentTool } from "./types";
import { useStore } from "@/state/store";
import { createNode } from "@/canvas/nodeFactory";
import { isNodeKind } from "@/types/node";

export const createNodeTool: AgentTool = {
  def: {
    name: "create_node",
    description:
      "Spawn a new node on the canvas. Returns the new node's id and default port ids. The node kind must be one of the mora kinds. Position is in canvas coordinates; if omitted, the node is placed near the origin. Params are deep-merged into the kind's defaults.",
    input_schema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: [
            "text-prompt", "llm-chat", "image-gen", "image-to-image",
            "video-gen", "image-display", "file-upload", "sticky",
          ],
        },
        position: {
          type: "object",
          properties: { x: { type: "number" }, y: { type: "number" } },
          required: ["x", "y"],
          additionalProperties: false,
        },
        params: { type: "object", description: "Node-kind-specific params to merge over defaults." },
      },
      required: ["kind"],
      additionalProperties: false,
    },
  },
  async execute(input: unknown): Promise<{ content: string; isError: boolean }> {
    const { kind, position, params } = input as {
      kind: string;
      position?: { x: number; y: number };
      params?: Record<string, unknown>;
    };
    if (!isNodeKind(kind)) return { content: `Unknown node kind: ${kind}`, isError: true };

    // Spread existing nodes to find a non-overlapping spawn spot if no position given.
    const existing = useStore.getState().nodes;
    const pos = position ?? findOpenSpot(existing);
    const node = createNode(kind, pos);
    if (params && typeof params === "object") {
      node.params = { ...(node.params), ...params };
    }
    useStore.getState().addNode(node);
    return {
      content: JSON.stringify({
        nodeId: node.id,
        inputs: node.inputs.map((p) => ({ id: p.id, kind: p.kind, label: p.label })),
        outputs: node.outputs.map((p) => ({ id: p.id, kind: p.kind, label: p.label })),
      }),
      isError: false,
    };
  },
};

function findOpenSpot(existing: { position: { x: number; y: number } }[]): { x: number; y: number } {
  // Simple grid walk: try positions on a 320x240 grid until one doesn't overlap.
  const GRID_X = 320;
  const GRID_Y = 220;
  const taken = new Set(existing.map((n) => `${Math.round(n.position.x / GRID_X)}:${Math.round(n.position.y / GRID_Y)}`));
  for (let r = 0; r < 20; r++) {
    for (let x = -r; x <= r; x++) {
      for (let y = -r; y <= r; y++) {
        if (Math.abs(x) !== r && Math.abs(y) !== r) continue;
        const key = `${x}:${y}`;
        if (!taken.has(key)) return { x: x * GRID_X, y: y * GRID_Y };
      }
    }
  }
  return { x: 0, y: 0 };
}
