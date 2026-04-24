import type { ReactNode } from "react";
import { useStore } from "@/state/store";
import { selectFirstSelectedNode } from "@/state/selectors";
import { StickyInspector } from "./inspectors/StickyInspector";
import { TextPromptInspector } from "./inspectors/TextPromptInspector";
import { LLMChatInspector } from "./inspectors/LLMChatInspector";
import { ImageGenInspector } from "./inspectors/ImageGenInspector";
import { ImageToImageInspector } from "./inspectors/ImageToImageInspector";
import { VideoGenInspector } from "./inspectors/VideoGenInspector";
import { ImageDisplayInspector } from "./inspectors/ImageDisplayInspector";
import { FileUploadInspector } from "./inspectors/FileUploadInspector";
import type {
  MoraNode, StickyNodeParams, TextPromptNodeParams, LLMChatNodeParams,
  ImageGenNodeParams, ImageToImageNodeParams, VideoGenNodeParams,
  ImageDisplayNodeParams, FileUploadNodeParams,
} from "@/types/node";
import { cn } from "@/lib/cn";

export function Inspector(): ReactNode {
  const node = useStore(selectFirstSelectedNode);
  const selectedCount = useStore((s) => s.selectedNodeIds.length);

  if (!node) {
    return (
      <InspectorShell title="Inspector">
        <div className="text-xs text-mora-fg-muted leading-relaxed">
          Select a node to edit its properties. Double-click an empty area of the canvas to add a node.
        </div>
      </InspectorShell>
    );
  }

  if (selectedCount > 1) {
    return (
      <InspectorShell title={`${selectedCount} nodes selected`}>
        <div className="text-xs text-mora-fg-muted">
          Multi-node editing arrives in a later milestone.
        </div>
      </InspectorShell>
    );
  }

  return (
    <InspectorShell title={NODE_TITLES[node.kind]} subtitle={node.id}>
      {renderInspector(node)}
    </InspectorShell>
  );
}

function renderInspector(node: MoraNode): ReactNode {
  switch (node.kind) {
    case "sticky":
      return <StickyInspector node={node as unknown as MoraNode<StickyNodeParams>} />;
    case "text-prompt":
      return <TextPromptInspector node={node as unknown as MoraNode<TextPromptNodeParams>} />;
    case "llm-chat":
      return <LLMChatInspector node={node as unknown as MoraNode<LLMChatNodeParams>} />;
    case "image-gen":
      return <ImageGenInspector node={node as unknown as MoraNode<ImageGenNodeParams>} />;
    case "image-to-image":
      return <ImageToImageInspector node={node as unknown as MoraNode<ImageToImageNodeParams>} />;
    case "video-gen":
      return <VideoGenInspector node={node as unknown as MoraNode<VideoGenNodeParams>} />;
    case "image-display":
      return <ImageDisplayInspector node={node as unknown as MoraNode<ImageDisplayNodeParams>} />;
    case "file-upload":
      return <FileUploadInspector node={node as unknown as MoraNode<FileUploadNodeParams>} />;
    default:
      return <div className="text-xs text-mora-fg-muted">No inspector yet for this node kind.</div>;
  }
}

const NODE_TITLES: Record<MoraNode["kind"], string> = {
  sticky: "Sticky Note",
  "text-prompt": "Text Prompt",
  "llm-chat": "LLM Chat",
  "image-gen": "Image Gen",
  "image-to-image": "Image Edit",
  "video-gen": "Video Gen",
  "image-display": "Image Display",
  "file-upload": "Upload",
  group: "Group",
};

function InspectorShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}): ReactNode {
  return (
    <div className={cn("mora-panel pointer-events-auto p-3 w-[300px] max-h-[70vh] overflow-y-auto")}>
      <div className="mb-3">
        <div className="text-sm font-semibold text-mora-fg">{title}</div>
        {subtitle ? <div className="text-[10px] font-mono text-mora-fg-faint mt-0.5">{subtitle}</div> : null}
      </div>
      {children}
    </div>
  );
}
