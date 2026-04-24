import type { AgentTool } from "./types";
import { useStore } from "@/state/store";
import { loadAssetBlob } from "@/assets/AssetRegistry";

export const readNodeOutputTool: AgentTool = {
  def: {
    name: "read_node_output",
    description:
      "Read the full output of a single node. For text outputs, returns the text verbatim. For image/video assets, returns a short JSON pointer { kind: 'asset', assetId, mime, sizeBytes }. Use this when you need more detail than read_canvas provides.",
    input_schema: {
      type: "object",
      properties: {
        nodeId: { type: "string", description: "ID of the node whose output you want." },
        maxBytes: { type: "integer", description: "Max bytes of text to return. Defaults to 8000.", minimum: 100, maximum: 200000 },
      },
      required: ["nodeId"],
      additionalProperties: false,
    },
  },
  async execute(input: unknown): Promise<{ content: string; isError: boolean }> {
    const { nodeId, maxBytes } = input as { nodeId: string; maxBytes?: number };
    const cap = Math.max(100, Math.min(maxBytes ?? 8000, 200_000));
    const node = useStore.getState().nodes.find((n) => n.id === nodeId);
    if (!node) return { content: `No node with id ${nodeId}`, isError: true };
    const out: unknown = node.output;
    if (out === undefined || out === null) {
      return { content: JSON.stringify({ nodeId, kind: node.kind, output: null }), isError: false };
    }
    if (typeof out === "string" && out.startsWith("a_")) {
      const blob = await loadAssetBlob(out);
      if (!blob) return { content: `Asset ${out} not found`, isError: true };
      return {
        content: JSON.stringify({ kind: "asset", assetId: out, mime: blob.type, sizeBytes: blob.size }),
        isError: false,
      };
    }
    if (typeof out === "string") {
      return { content: out.length > cap ? `${out.slice(0, cap)}…[truncated]` : out, isError: false };
    }
    try {
      const s = JSON.stringify(out);
      return { content: s.length > cap ? `${s.slice(0, cap)}…[truncated]` : s, isError: false };
    } catch {
      return { content: "(unserializable output)", isError: true };
    }
  },
};
