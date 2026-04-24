import type { MoraNode, NodeKind, NodePosition, ParamsFor } from "@/types/node";
import { newNodeId } from "@/lib/id";

interface NodeBlueprint {
  inputs: MoraNode["inputs"];
  outputs: MoraNode["outputs"];
  defaultParams: unknown;
}

const BLUEPRINTS: Record<NodeKind, NodeBlueprint> = {
  sticky: {
    inputs: [],
    outputs: [],
    defaultParams: { text: "", color: "yellow" } satisfies ParamsFor<"sticky">,
  },
  "text-prompt": {
    inputs: [],
    outputs: [{ id: "out", kind: "text", label: "text" }],
    defaultParams: { text: "" } satisfies ParamsFor<"text-prompt">,
  },
  "llm-chat": {
    inputs: [{ id: "prompt", kind: "text", label: "prompt", multi: true }],
    outputs: [{ id: "out", kind: "text", label: "text" }],
    defaultParams: {
      provider: "openai",
      model: "gpt-4o",
      systemPrompt: "",
      temperature: 0.7,
      maxTokens: 1024,
    } satisfies ParamsFor<"llm-chat">,
  },
  "image-gen": {
    inputs: [
      { id: "prompt", kind: "text", label: "prompt" },
      { id: "negative", kind: "text", label: "negative" },
    ],
    outputs: [{ id: "image", kind: "image", label: "image" }],
    defaultParams: {
      provider: "openai",
      model: "gpt-image-1",
      size: "1024x1024",
      count: 1,
    } satisfies ParamsFor<"image-gen">,
  },
  "image-to-image": {
    inputs: [
      { id: "image", kind: "image", label: "image", multi: true },
      { id: "instruction", kind: "text", label: "instruction" },
    ],
    outputs: [{ id: "image", kind: "image", label: "image" }],
    defaultParams: {
      provider: "openai",
      model: "gpt-image-1",
      strength: 0.7,
    } satisfies ParamsFor<"image-to-image">,
  },
  "video-gen": {
    inputs: [
      { id: "prompt", kind: "text", label: "prompt" },
      { id: "image", kind: "image", label: "ref image" },
    ],
    outputs: [{ id: "video", kind: "video", label: "video" }],
    defaultParams: {
      provider: "fal",
      model: "fal-ai/kling-video/v2/standard/text-to-video",
      durationSec: 5,
      aspect: "16:9",
    } satisfies ParamsFor<"video-gen">,
  },
  "image-display": {
    inputs: [{ id: "image", kind: "image", label: "image" }],
    outputs: [],
    defaultParams: { fit: "contain", showCaption: true } satisfies ParamsFor<"image-display">,
  },
  "file-upload": {
    inputs: [],
    outputs: [{ id: "out", kind: "any", label: "file" }],
    defaultParams: { acceptKind: "image" } satisfies ParamsFor<"file-upload">,
  },
  group: {
    inputs: [],
    outputs: [],
    defaultParams: { label: "Group", color: "neutral", collapsed: false } satisfies ParamsFor<"group">,
  },
};

export function createNode(kind: NodeKind, position: NodePosition): MoraNode {
  const bp = BLUEPRINTS[kind];
  const now = Date.now();
  const node: MoraNode = {
    id: newNodeId(),
    kind,
    position,
    inputs: bp.inputs,
    outputs: bp.outputs,
    params: bp.defaultParams as Record<string, unknown>,
    status: { state: "idle" },
    createdAt: now,
    updatedAt: now,
  };
  // Frame kind defaults to a roomy size so children fit on first drop.
  if (kind === "group") node.size = { w: 480, h: 320 };
  return node;
}

export function getBlueprint(kind: NodeKind): NodeBlueprint {
  return BLUEPRINTS[kind];
}
