import type { AgentTool } from "./types";
import { buildCanvasSnapshot } from "./canvasView";

export const readCanvasTool: AgentTool = {
  def: {
    name: "read_canvas",
    description:
      "Return a compact JSON view of the canvas: all nodes (with their kind, params, ports, status, and a preview of their output) and all edges. Output previews for large payloads are truncated. Use this at the start of every turn to understand what's on the canvas.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  async execute(): Promise<{ content: string; isError: boolean }> {
    const snap = buildCanvasSnapshot();
    return { content: JSON.stringify(snap, null, 2), isError: false };
  },
};
