export const NODE_KINDS = [
  "text-prompt",
  "llm-chat",
  "image-gen",
  "image-to-image",
  "video-gen",
  "image-display",
  "file-upload",
  "sticky",
  "group",
] as const;

export type NodeKind = (typeof NODE_KINDS)[number];

export const PORT_KINDS = ["text", "image", "video", "json", "any"] as const;
export type PortKind = (typeof PORT_KINDS)[number];

export interface Port {
  id: string;
  kind: PortKind;
  label: string;
  multi?: boolean;
}

export type NodeStatus =
  | { state: "idle" }
  | { state: "queued" }
  | { state: "running"; startedAt: number; progress?: number }
  | { state: "streaming"; partial: string }
  | { state: "success"; finishedAt: number }
  | { state: "error"; finishedAt: number; message: string; retryable: boolean }
  | { state: "cancelled" };

export interface NodePosition { x: number; y: number }
export interface NodeSize { w: number; h: number }

/** A mora canvas node. Generic over its params and output payload. */
export interface MoraNode<TParams = Record<string, unknown>, TOutput = unknown> {
  id: string;
  kind: NodeKind;
  position: NodePosition;
  size?: NodeSize;
  inputs: Port[];
  outputs: Port[];
  params: TParams;
  output?: TOutput;
  assetIds?: string[];
  status: NodeStatus;
  createdAt: number;
  updatedAt: number;
}

// ---- Node-kind-specific param shapes ----

export interface StickyNodeParams {
  text: string;
  color: "yellow" | "pink" | "green" | "blue" | "purple" | "neutral";
}

export interface TextPromptNodeParams {
  text: string;
}

export interface LLMChatNodeParams {
  provider: "openai" | "anthropic" | "google";
  model: string;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
}

export interface ImageGenNodeParams {
  provider: "openai" | "google" | "fal" | "replicate";
  model: string;
  size: string;        // "1024x1024" | "1024x1792" | …
  count: number;       // 1..4
  seed?: number;
  negativePrompt?: string;
}

export interface ImageToImageNodeParams {
  provider: "openai" | "fal" | "replicate" | "google";
  model: string;
  strength: number;    // 0..1
}

export interface VideoGenNodeParams {
  provider: "google" | "fal" | "replicate";
  model: string;
  durationSec: number;
  aspect: "16:9" | "9:16" | "1:1";
}

export interface ImageDisplayNodeParams {
  fit: "contain" | "cover";
  showCaption: boolean;
}

export interface FileUploadNodeParams {
  acceptKind: "image" | "video";
  fileName?: string;
}

export interface GroupNodeParams {
  label: string;
  color: "neutral" | "violet" | "cyan" | "amber" | "rose" | "emerald";
  collapsed: boolean;
}

// ---- Map of node-kind → param shape (used by helpers/inspectors) ----
export interface NodeParamMap {
  "sticky": StickyNodeParams;
  "text-prompt": TextPromptNodeParams;
  "llm-chat": LLMChatNodeParams;
  "image-gen": ImageGenNodeParams;
  "image-to-image": ImageToImageNodeParams;
  "video-gen": VideoGenNodeParams;
  "image-display": ImageDisplayNodeParams;
  "file-upload": FileUploadNodeParams;
  "group": GroupNodeParams;
}

export type ParamsFor<K extends NodeKind> = NodeParamMap[K];

export const isNodeKind = (s: string): s is NodeKind =>
  (NODE_KINDS as readonly string[]).includes(s);
