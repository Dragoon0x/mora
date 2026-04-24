import type { NodeTypes } from "@xyflow/react";
import { StickyNoteNode } from "./StickyNoteNode";
import { TextPromptNode } from "./TextPromptNode";
import { LLMChatNode } from "./LLMChatNode";
import { ImageGenNode } from "./ImageGenNode";
import { ImageToImageNode } from "./ImageToImageNode";
import { VideoGenNode } from "./VideoGenNode";
import { ImageDisplayNode } from "./ImageDisplayNode";
import { FileUploadNode } from "./FileUploadNode";
import { GroupNode } from "./GroupNode";
import type { NodeKind } from "@/types/node";

/** Map of mora NodeKind → React Flow node component. */
export const nodeTypes: NodeTypes = {
  sticky: StickyNoteNode,
  "text-prompt": TextPromptNode,
  "llm-chat": LLMChatNode,
  "image-gen": ImageGenNode,
  "image-to-image": ImageToImageNode,
  "video-gen": VideoGenNode,
  "image-display": ImageDisplayNode,
  "file-upload": FileUploadNode,
  group: GroupNode,
};

export function isRenderableKind(kind: NodeKind): boolean {
  return kind in nodeTypes;
}
